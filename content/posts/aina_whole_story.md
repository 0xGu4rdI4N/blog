---
title: 'AINA: the whole story'
date: '2026-12-30'
readTime: '39 min'
type: 'project'
tags: ['analog design', 'eda', 'agents', 'reinforcement learning', 'llm post-training', 'benchmarks']
excerpt: 'The full AINA story from start to finish: testing whether small models understand analog physics, building a simulator-checked sizing agent with dual-tier memory, catching a bug that invalidated its early results, and training a 4B model that reaches more held-out goals than random search.'
---

How I went from testing whether small language models understand analog physics, to building a simulator-checked sizing agent, to catching a bug that wiped out its early results, to training a 4B model that works on circuits it had never seen.

This is the full project from start to finish, written so I can read it straight through and use the last section to prepare for interviews.

- [The choices behind the project](#the-choices-behind-the-project)
- [1. The short version](#1-the-short-version)
- [2. The problem](#2-the-problem)
- [3. The loop and the stack](#3-the-loop-and-the-stack)
- [4. Before sizing: can the model do the physics?](#4-before-sizing-can-the-model-do-the-physics)
- [5. The first agent and its memory](#5-the-first-agent-and-its-memory)
- [6. The bug that reset the story](#6-the-bug-that-reset-the-story)
- [7. What survived the fix](#7-what-survived-the-fix)
- [8. Building an answer key by trial and error](#8-building-an-answer-key-by-trial-and-error)
- [9. Teaching the 4B model](#9-teaching-the-4b-model)
- [10. Practice with a score](#10-practice-with-a-score)
- [11. The exam: unseen circuits](#11-the-exam-unseen-circuits)
- [12. Limits and what I would do next](#12-limits-and-what-i-would-do-next)
- [13. What I would tell past me](#13-what-i-would-tell-past-me)
- [14. Interview quick reference](#14-interview-quick-reference)
  - [The 30-second pitch](#the-30-second-pitch)
  - [The 2-minute walkthrough](#the-2-minute-walkthrough)
  - [Numbers to remember](#numbers-to-remember)
  - [Likely questions and short answers](#likely-questions-and-short-answers)
  - [Claims you can and cannot make](#claims-you-can-and-cannot-make)
  - [Mini glossary](#mini-glossary)

<a id="the-choices-behind-the-project"></a>

## The choices behind the project

| Assumption | What I chose | Why |
|---|---|---|
| The judge | ngspice-47 with SkyWater 130 nm transistor models | Open and repeatable; no chip was made or laid out |
| A passing design | Every target in its goal is met (up to six specs) | A design that misses one is not usable |
| Scope | Size a fixed op-amp topology, not invent new circuits | Matches what human designers do most of the time |
| Reasoning benchmark | Four qualitative questions inspired by Razavi's textbook | Checks causal intuition before trusting a model to size |
| Agent flow | ReAct: observe, reason, act, observe, repeat | Simple closed loop that every later method could plug into |
| Memory | Short-term run scratchpad plus a transferable rule playbook | Numbers from one circuit do not transfer; trade-offs do |
| Allowed sizes | W 1 to 80 µm, L 0.35 to 2 µm, Cc 0.2 to 10 pF | Keeps the search in a sensible range; some lengths were fixed |
| Kind of move | Raise or lower one size by a percentage, or say "success" | Small moves are easy to check and explain |
| Lessons worth keeping | Only from successful runs, with circuit numbers removed | So they can carry over to other circuits |
| Practice goals | Taken from designs that were actually simulated, then loosened slightly | So each goal is known to be reachable |
| Written reasons | Filled from templates; no number outside the prompt | So no measurement can be invented |
| Teacher | A simulator search that looks one move ahead, sometimes two | Affordable, though it can miss coupled pairs |
| Reward | For a whole attempt, fewer simulations is better | It matches the cost I care about |
| Seeds and budget | 3 seeds at 15 simulations for the fixed spec; 1 seed for the fine-tuned model | Small enough to run often; limits how strong the claims can be |

<a id="1-the-short-version"></a>

## 1. The short version

**What we have so far:** Nothing yet. This is the entry point.

**What this section is about:** The whole project in a few paragraphs, including the result that had to be thrown away.

I built **AINA** (AI for analog, and a word for "mirror" in Hindi and Urdu, like the current mirror at the heart of an amplifier). The goal was to make a model that chooses transistor sizes, lets a real circuit simulator check every move, and stops only when the circuit meets all its targets.

The project went through four phases:

1. **Could a small model do the physics?** I wrote a four-question reasoning test based on Razavi's analog CMOS textbook and ran local Qwen 2.5 models on it. Not one configuration passed a question. Even the 14B model made fatal physics errors, and an 8-bit 7B model made the same conceptual mistake as the 4-bit one. Reasoning about circuits did not come for free with scale.
2. **The first agent and its memory.** I built a ReAct loop around a local 7B model, called ngspice after every move, and added two kinds of memory: a short-term record of recent moves and a persistent playbook of general sizing rules, grown only from successful runs after stripping out circuit-specific numbers. Early results looked strong, including a reported 50% passing rate and 53% less active transistor width. Then I found a simulator bug.
3. **The correction.** The simulator code returned a fixed phase margin and bandwidth for every design. They passed every target, so those two specs were never really checked. Re-simulating all 114 earlier designs reported as passing showed that almost none still passed. The headline numbers from Part 2 were withdrawn. After the fix, the 7B memory agent still beat random, Latin hypercube and Bayesian optimization on a small budget: on a 9-parameter two-stage amplifier with 15 simulations, it reached a passing design in 3 of 3 runs, within 5 to 7 simulations, while Bayesian optimization reached 0 of 3.
4. **A trained 4B model.** To remove the need for hand-written rules and a bigger prompted model, I trained a released 4B sizing model on examples generated by a simulator search. Plain copying worked, a longer memory made it worse, coaching it on its own mistakes fixed that, and reinforcement learning made it somewhat faster. On 46 goals across two unseen circuits, the trained model reached 31 goals against 21 for random moves, and 23 within 15 simulations after reinforcement learning against 8 for random.

> **Follows:** from the corrected study: the work includes a benchmark finding, an agent design, a correction, and a trained small model. The result is a sample-efficient search helper on these circuits, not a solved analog design tool.

<a id="2-the-problem"></a>

## 2. The problem

**What we have so far:** The project is about choosing component sizes in an analog circuit so that a simulator confirms every target is met.

**What this section is about:** Why analog sizing is hard, what the knobs are, and where a language model can help.

Digital circuits scale because discrete logic hides transistor imperfections behind clean 0s and 1s. Analog circuits work in a continuous, non-linear world where every transistor affects several specs at once. Designers usually do not invent a new circuit for every chip. They pick a known foundation, such as a two-stage Miller op-amp, and spend days sizing its parts for the process and targets.

An **op-amp** is a basic building block that makes a small voltage difference larger. It has several targets to meet at once: gain, phase margin (safety from oscillating), bandwidth, slew rate (how fast the output can change), CMRR (ignoring noise common to both inputs), and power. Fixing one often breaks another.

An analog team also has a slow handoff: the designer sizes transistors in an ideal schematic, then layout draws the physical masks and the extra wiring capacitance and resistance change the results. That forces rounds of resizing and re-layout. AINA does not solve layout or post-layout design. It takes the first step: sizing a fixed circuit in simulation, with the simulator as an honest judge.

**First, what is being changed?** An amplifier is built from **transistors**. Think of each one as a tap for electric current. The gate is the handle. Current flows between the source and the drain through the strip under the gate. That strip has two sizes to choose: its width **W** and its length **L**. The other adjustable part is a capacitor, a small store of charge that helps keep the amplifier stable.

![A transistor from above showing gate, source, drain, width W and length L, and a size scale comparing 130 nm, 150 nm and the allowed lengths](/blog/images/aina_whole_story/transistor.png)

**What is 130 nm?** It is the name of the chip-making generation, here SkyWater's open SKY130 recipe. It is not the size of every part. The shortest gate the ordinary 1.8 V transistor in this recipe allows is 150 nm; the smallest length used in this project's searches is 350 nm.

> **Assumption:** The search may only pick sizes inside limits set for each circuit: widths from 1 to 80 µm, lengths from 0.35 to 2 µm, and the capacitor between 0.2 and 10 pF. Some lengths were kept fixed.
>
> **Follows:** from those limits: no design here uses the shortest gate the recipe allows.

A human designer uses physics intuition to decide which knob to turn. A black-box optimizer only sees numbers going in and out. That difference is the opening for a model that can reason about the circuit while a simulator keeps it honest.

<a id="3-the-loop-and-the-stack"></a>

## 3. The loop and the stack

**What we have so far:** The task is to pick a few sizes so six specs pass at once.

**What this section is about:** The repeated loop, the division of labour, and the open tools behind it.

One turn of the loop goes like this:

1. **Look at the circuit.** The wiring stays fixed. Only the sizes can change.
2. **Choose one move.** For example: power is too high, so make one transistor narrower.
3. **Simulate.** ngspice calculates how the changed circuit behaves.
4. **Read the six results.** Which specs are met now, and which are still missed?
5. **Go again** with what was just learned, until every target in the goal is met.

Here is the same turn as a picture. The thing that chooses the move is the **model**.

![Animated sizing loop: circuit, model, move, simulator, measurements, verdict](/blog/images/aina_whole_story/loop.gif)

> **Assumption:** The judge is ngspice, an open circuit simulator, using the SkyWater 130 nm transistor models. A design passes only if every target in its goal is met. The model makes one kind of move: raise or lower a size by a percentage, or say "success".
>
> **Follows:** from those choices: the price of any method is the number of simulations it needs to reach a pass.

The useful split of labour is not "LLM versus optimizer". Each part gets the job it is better at:

- **Language model:** reads the circuit description and the targets, explains the trade-offs, and proposes a move or decides to stop.
- **Simulator:** measures what actually happened to the real circuit model. It never guesses.
- **Optimizers:** random search, Latin hypercube and Bayesian optimization serve as baselines that only see numbers in and numbers out, so any gain can be attributed to the circuit reasoning and the harness.

The stack was deliberately small and open:

- **Physics:** ngspice-47 with SkyWater SKY130 BSIM4 transistor models. BSIM4 is the industry-standard set of transistor equations, with about 200 parameters tuned for a particular foundry process; using it means simulation matches real silicon behaviour far better than textbook square-law formulas.
- **Brain:** local Qwen 2.5 models (7B and 14B) through Ollama on a 16 GB machine, so runs had no API cost. Later I moved to a released 4B sizing model for the fine-tuning stage.
- **Harness:** plain Python, with no agent framework. The loop, prompts, action parsing and memory are visible and testable. Every component has an offline mock path.
- **Observability:** Arize Phoenix with OpenTelemetry recorded every simulation step, prompt, token count and parameter change, and runs were saved as JSONL files for reproduction.
- **Fair comparison:** every method uses the same evaluator and result format, so all get the same budget.
- **Testing:** 191 unit tests, with a fast analytic mock simulator so the suite runs without SPICE or a language model.

The first question was more basic than sizing: can a small local model even reason about what the parts do?

<a id="4-before-sizing-can-the-model-do-the-physics"></a>

## 4. Before sizing: can the model do the physics?

**What we have so far:** A loop, an open simulator stack and baseline optimizers.

**What this section is about:** The reasoning benchmark from Part 1, and why I stopped expecting general-purpose scale to solve analog design.

For measurement, I chose two public suites as targets: LOADBench, which has six analog design tasks (I focused on its inverse sizing task), and Razavi-Bench. Before those, I wrote a small custom test of my own: four qualitative questions based on Behzad Razavi's *Design of Analog CMOS Integrated Circuits* textbook. They cover operating regions and headroom, channel-length modulation and intrinsic gain, differential amplifiers and CMRR, and Miller compensation. Each response was scored on three things: signs of sensitivity (does increasing W increase drain current?), boundary invariants (does a device stay in saturation?), and exact algebra.

The results were the first real warning that the problem would not be solved by prompting:

| Model | Passed | Average score | Representative failure |
|---|---|---|---|
| Qwen 2.5 7B, 4-bit | 0 of 4 | 10.0% | Dropped W/L from the drain-current formula |
| Qwen 2.5 7B, 8-bit | 0 of 4 | 12.5% | Same conceptual error as 4-bit |
| Qwen 2.5 Math 7B, 8-bit | 0 of 4 | 5.0% | Used W times L (area) instead of W/L, and invented a square root |
| Qwen 2.5 14B, 4-bit | 0 of 4 | 38.8% | Factor-of-2 error in critical aspect ratio; claimed longer L lowers output resistance |

Three findings changed the plan:

1. **Quantization was not the bottleneck.** Moving the 7B model from 4-bit to 8-bit did not fix the missing W/L factor, so the gap lived in the model's weights rather than in compression.
2. **A math-specialized model was not enough.** The Math 7B model produced fluent algebra with dimensionally wrong physics.
3. **Scale helped but did not finish the job.** The 14B model knew more vocabulary and scored highest, but still failed all four questions with fatal physical errors. A larger model that is confidently wrong about a spec is worse than a model that knows it is unsure.

> **Follows:** from the benchmark: general-purpose pre-training up to 14B does not produce reliable analog reasoning, so the model needs domain grounding from outside its weights, either retrieved knowledge, simulator feedback, or training. That is the reason the rest of the project puts a simulator in the loop.

The same lesson shaped the split of labour: a language model is useful for interpreting specs, explaining trade-offs and proposing a move, while a simulator or optimizer should do the numerical search. The language model was never asked to compute final sizes from an equation alone. I later learned that a broader public Razavi-Bench already existed; my four-question test is a small diagnostic, not that full public benchmark.

<a id="5-the-first-agent-and-its-memory"></a>

## 5. The first agent and its memory

**What we have so far:** Small models reason poorly about circuit physics, but can still read text and follow a loop.

**What this section is about:** The Part 2 agent design: ReAct, the three knowledge layers, dual-tier memory, and the limits of prompt-level memory.

The first agent was deliberately simple: a **ReAct** loop (Reason plus Act). It observes the circuit measurements, reasons about the trade-off in words, picks one sizing move, observes what the simulator reports, and repeats. The wiring stays fixed.

**The episodic overfitting trap.** The obvious idea is to save successful moves in a memory file and show them back to the model. That breaks quickly. A note like "keep W8 below 50 µm to avoid a power violation" is useless or harmful on the next circuit if the power budget, load capacitor, supply or topology changes. A small model cannot sort through conflicting numeric rules, and memorizing specific coordinates does not teach general sizing.

So the memory was designed around three layers of analog knowledge, and a knowledge that moves between circuits is stored in the middle and top layers, not as raw numbers:

| Layer | What it contains | Scope |
|---|---|---|
| 1. Device and technology knowledge | PDK device curves and physics invariants, such as saturation headroom | Valid across the process |
| 2. Causal trade-off graph | Qualitative sensitivities and couplings, such as "raising Cc slows slew rate but improves phase margin" | Valid for a topology across targets |
| 3. Procedural sizing recipe | An order of operations and heuristic search strategy | Transferable across circuits |

**The dual-tier memory** separated two kinds of notes:

- **Short-term working memory:** a sliding window of the recent moves in the current run, why each was made, and what changed. It records the model's own reasoning and the simulator's reply. It is discarded when the run ends.
- **Rule playbook:** a persistent store of general rules, seeded with four textbook trade-offs and grown from successful runs. A rule says what to do in a situation, not a coordinate to copy.

Between them sat the **inductive distillation filter**. It had three rules:

1. **Quality gate:** learn only from a run that met every spec and improved the objective. Failed trajectories are discarded as training signal for the playbook.
2. **De-parameterization:** remove the exact micrometer and picofarad values and rewrite the move as a ratio or operating regime, so it can transfer to another circuit.
3. **Procedural rule synthesis:** turn the coordinated moves that worked into a reusable playbook rule.

A circuit arrives as a **netlist**, a text list of parts and the wires they touch. Names like `M1` say nothing about what a part does. So a small program follows the wires and labels each part with its job, such as input pair, active load, second-stage driver, bias tail or compensation capacitor.

![A netlist goes into the role tagger and comes out as device jobs](/blog/images/aina_whole_story/roles.png)

> **Follows:** from the labels: the model can say "widen the input pair" on a circuit it has never seen, because it works with jobs instead of part names.
>
> **Future improvement:** The roles are flat, and the model never sees the wiring. That hides which of several current mirrors is which, which bias feeds two stages, and where a compensation capacitor connects. A role-tagged wiring graph (roles plus shared net names) would keep the transfer to unseen circuits while preserving that structure.

The agent got those notes on every turn:

![Short-term memory and a rule playbook feeding the agent](/blog/images/aina_whole_story/memory.png)

> **Assumption:** A lesson is worth keeping only from a run that reached every spec, and only after the circuit-specific numbers are stripped out.
>
> **Follows:** from that filter: the playbook grows with ideas that can transfer, and failed runs do not pollute it.
>
> **Future improvement:** Failed runs are thrown away completely, though short-term memory still records them during the run. That loses what *not* to do: the moves that stalled a run or hurt another spec on the way. Keeping lessons from those negative steps, apart from the trusted playbook, would use that signal safely.

Even with memory, prompt-level reasoning has three known failure modes on coupled circuits:

1. **Coupling blindness:** the model fixes slew rate by shrinking the capacitor, then breaks phase margin, then grows the capacitor back, bouncing between two moves.
2. **Credit assignment:** if a move changed two sizes at once, the model cannot tell which one caused a regression.
3. **Missing compensatory physics:** a human knows that shrinking the Miller capacitor must be paired with increasing the second-stage driver width to keep the poles apart, while a small model may not retrieve that reflex.

My answer at the time was explicit scaffolding: detect a coupling collision and give a written compensatory directive, naming the two specs that fought and the coordinated pair of moves to try. That worked for standard two-stage op-amps, but it was hand-crafted and would not scale to multistage, bandgap or PLL circuits. This was the point of Part 2: prompt engineering can stabilise a known topology, but making the model internalise the causal structure would need weight updates.

**What Part 2 reported, and what happened to it.** Using the dual-tier memory on a two-stage bottleneck test, Part 2 reported a 50% passing rate over 30 simulations, versus 0% for a stateless agent and about 17% for Bayesian optimization, plus 53% less active transistor width than Bayesian optimization. A follow-up transfer test reported faster feasibility and lower loss with the distilled rules. Those early live-simulation numbers were the main evidence for the architecture. They were also the ones hit by the measurement bug, and they are withdrawn.

<a id="6-the-bug-that-reset-the-story"></a>

## 6. The bug that reset the story

**What we have so far:** A benchmark that showed weak physics reasoning, and a dual-tier memory agent whose impressive live-simulation numbers from Part 2 were withdrawn.

**What this section is about:** The measurement bug, how I caught it, and exactly which claims no longer hold.

Until 12 December, the live simulation path did not actually measure phase margin or bandwidth. It returned constants, 65° and 8.5 MHz, for every design. Those constants satisfied every target used in the early experiments. So the simulator was checking gain, CMRR, power and slew rate, while two key specs were always counted as passed.

That single defect affected the Part 2 experiments, the transfer benchmark, and the earlier reinforcement learning policies. The reasoning benchmark from Part 1 is unaffected because it does not use the live simulator metrics. The architecture and ideas in Part 2 are also untested rather than disproved, but their reported numbers cannot be cited.

Here is the audit of the claims:

| Part 2 claim | After re-checking with fixed measurements |
|---|---|
| Memory agent passed 15 of 30 designs (50%) | Of its 12 unique reported-passing designs, 0 still pass; phase margin fails at 32° to 56° |
| The memory agent found designs with 53% less active width than Bayesian optimization | The comparison included designs that do not pass, so the area claim has no basis |
| Transferred memory sped up feasibility from 7 to 5 simulations | Before fix, not valid evidence; corrected runs use a different comparison |
| Bayesian optimization found 6 passing designs in the transfer test | All 6 fail bandwidth |
| Agent and hybrid found 8 and 20 passing designs in the later comparison | After re-check, 1 and 6 remain |

I replaced the constants with real measurements: phase margin and bandwidth from the AC sweep, power from the operating point, and slew rate from the actual step response. A metric that cannot be measured is reported as missing and counts as a failed spec. Each simulation also runs in its own private directory.

Gain and CMRR reproduced exactly. Every new failure was in a spec that had been hardcoded as passed. All 114 designs from earlier live runs that had been reported as feasible were re-simulated for the audit.

> **Assumption:** A measurement is only trustworthy when a second, independent path agrees with it. I checked the new measurements against ngspice's own measurement commands: agreement was within 0.09% for bandwidth and 0.04° for phase margin on ten random designs.
>
> **Follows:** from that check: the corrected results below are the only ones used as evidence in this story.

<a id="7-what-survived-the-fix"></a>

## 7. What survived the fix

**What we have so far:** Corrected measurements and a clean slate.

**What this section is about:** The corrected comparison that still holds, and its limits.

With all six specs measured, I ran the same 9-parameter two-stage amplifier through the methods on a 15-simulation budget and three seeds:

| Method, 15 simulations per run | Runs that found a passing design | First passing simulation | Mean passing fraction |
|---|---|---|---|
| Dual-tier 7B memory agent | 3 of 3 | 5, 7, 5 | 46.7% |
| Random sampling | 1 of 3 | 7 | 2.2% |
| Latin hypercube | 0 of 3 | none | 0% |
| Bayesian optimization | 0 of 3 | none | 0% |

> **Assumption:** One circuit, 9 tunable sizes, 15 simulations per run, 3 seeds, and the same starting points and targets for every method.
>
> **Follows:** from that small budget: the agent finds a passing design quickly while Bayesian optimization finds none in 45 simulations. This does not show Bayesian optimization is bad in general; with 9 parameters and very few tries, its model has little to learn from.

This is the corrected version of the memory agent's result. It still needs a 7B model and hand-written rules. The next question was whether a smaller model could learn the skill itself.

<a id="8-building-an-answer-key-by-trial-and-error"></a>

## 8. Building an answer key by trial and error

**What we have so far:** A prompted 7B agent works, but it depends on hand-written rules.

**What this section is about:** How I generated training examples whose answers were checked in the simulator.

I started from a released 4-billion-parameter sizing model (SLIC, built on Qwen). It had been trained on a different, 65 nm chip process. On my circuit it reached no passing design and produced valid moves only 27% to 64% of the time.

To retrain it, I needed **worked examples**: a design on one side and a good next move on the other. Asking a bigger language model would only give guesses. So I wrote a program that finds each answer by trying moves in the simulator. I call it the **search expert**, or the **teacher**. For every design it does this:

1. **Nudge every size once:** 25% up and 20% down, simulating each one.
2. **Zoom in on the best three:** try smaller and bigger steps, and try them in pairs among those three.
3. **Keep the winner:** the move that gets closest to all the targets, must beat the current design, and between near-equals the smaller change wins.
4. **Write it down** as one training example.

![The search expert probes, refines, keeps the best move and writes a training example](/blog/images/aina_whole_story/expert.png)

Here is one real example from the training set, shortened:

| Part of the example | What it says |
|---|---|
| What the model sees | Power is 98 µW and must be at most 72 µW. Bandwidth, stability and noise rejection are fine |
| The answer: the move | Narrow the second-stage current-source transistor by 40% |
| The answer: the reason | Power depends on the total bias current, and a narrower current-setting transistor draws less |

The data run produced 1,500 episodes on three training circuits, about 93,000 simulations in total, and 4,597 examples (3,970 for training). Every example's written reason was checked to contain no number that was not already in the prompt.

> **Assumption:** Practice goals are copied from random designs that were actually simulated, then loosened slightly. Starting points range from nearly right to badly broken. The teacher looks one move ahead, and two only when its best move would break a spec already met. The written reason comes from fill-in templates.
>
> **Follows:** from the simulator choosing each answer: every move was tried in the simulator, and nearly every one improves a target that was being missed.
>
> **Future improvement:** The teacher tests each size on its own first, so a pair of moves that only helps together is missed if neither half reaches the top three. Trying every pair, in all four direction combinations, would cost 144 extra simulations per turn instead of a few. A cheaper search for likely coupled pairs would close the gap.

The worked examples exist. Now the 4B model has to learn from them.

<a id="9-teaching-the-4b-model"></a>

## 9. Teaching the 4B model

**What we have so far:** A teacher that writes simulator-verified examples, and a 4B student that starts unable to use this circuit.

**What this section is about:** Supervised fine-tuning, a surprise about memory, and coaching the model on its own mistakes.

The first round was **supervised fine-tuning (SFT)**: show the model the worked examples and train it to give the teacher's move. I used **LoRA**, a light method that trains a small add-on instead of every weight. The run took 56 minutes on one GPU and cost about $2.

The change was large. On the fixed two-stage circuit:

| Model, 15 simulations | Runs reaching a passing design | First passing simulation | Valid moves |
|---|---|---|---|
| Released 4B model, not tuned | 0 of 3 | none | 27% to 64% |
| 4B after SFT | 3 of 3 | 13, 3, 6 | 100% |

Because the environment, prompt, seeds and budget were the same, the fine-tuning itself caused the gain. The 4B model now matched the 7B prompted agent's reliability on this circuit, with one model call per step and no hand-written rules.

Then I tried to make it better by showing each example with its last four moves and a short reflection. The usual training score got **better**. The designer got **worse**.

![The teacher's history only contains helpful moves; the student repeats its own claims](/blog/images/aina_whole_story/copy.png)

The teacher only writes examples for moves that help and stops at a real success. Its examples never show what to do after a wrong "success". The longer-history model learned to copy whatever move was at the bottom of its recent history. When a wrong success claim got no reply, it simply made the claim again. The variant reached 2 of 3 runs and made 12 false success claims, even though its validation loss fell by 15%.

> **Follows:** from that failure: a lower training loss is not a better designer. You have to let the model drive and watch.

So I let it drive. This recipe is called **DAgger** (dataset aggregation): run the student, let it reach the states its own mistakes create, and have the teacher label those states too.

![Student plays, teacher marks, new worked examples, train again](/blog/images/aina_whole_story/dagger.png)

I rolled the longer-history model out on the training circuits for 40 episodes and labelled every state it visited with the teacher: 238 new examples, 17 of them right after a rejected success claim. I also changed the environment so a rejected claim names the unmet spec, and the episode continues. Retraining on the old data plus the new examples gave the final SFT model, called **v4**.

On the fixed circuit, v4 reached a passing design at simulation 5 instead of 13 for the first SFT model. Its one false claim was rejected for missing gain, and it fixed that on the next move:

![A real run: four moves, a rejected success claim, one more move, accepted](/blog/images/aina_whole_story/trace.png)

Two limits stayed. This was one seed, so the speed-up needs confirmation. And on a different circuit family (a Symmetrical OTA) v4 still reached 0 of 15 on a fixed spec, so the recovery examples did not transfer there.

Imitation can only be as good as the teacher. Can the model find something better on its own?

<a id="10-practice-with-a-score"></a>

## 10. Practice with a score

**What we have so far:** A coached 4B model that recovers from some mistakes.

**What this section is about:** Reinforcement learning (RL): the model tries, the simulator scores, and behaviour that scores well becomes more likely. The variant I used is called **GRPO**, which compares several tries of the same task with each other.

My first attempt rewarded each move by how good the next design looked. It did nothing: the supervised model already copied a teacher that picks the best single move. Rewarding a greedy move teaches something the model already knew.

![A score after every move taught nothing; a score for the whole attempt worked](/blog/images/aina_whole_story/rl.png)

So I scored the **whole attempt** instead. Several full episodes are rolled out for each task. Reaching the goal earns more the fewer simulations it used; missing earns the best score reached; invalid moves, moves that change nothing and false success claims lose a little. The return for the whole episode becomes the learning signal for every move in it.

> **Assumption:** An episode that reaches the goal returns 1 plus 0.5 times (T + 1 - s) / T, where T is the simulation budget and s is the simulation at which it reached the goal. Otherwise it returns its best spec score. Invalid moves, no-op moves and false success claims cost 0.05 each.
>
> **Follows:** from that reward: the model is pushed to be quicker. It got somewhat quicker: more goals within a small budget, though not reliably faster goal by goal. It did not solve more goals.

The run took 24 steps, about 4 hours and about $20 on one GPU. On 64 validation tasks from the training circuits, it reached the same 48 goals as the supervised model but with a median of 4 simulations instead of 5. The paired faster/slower test was not significant (17 versus 12, p = 0.40), and the false-claim penalty turned out too weak: false claims spiked to 43 during one training step.

One question is left, and it is the one I care about most: does any of this work on a circuit it never studied?

<a id="11-the-exam-unseen-circuits"></a>

## 11. The exam: unseen circuits

**What we have so far:** Three versions of a small model: taught, coached and practised.

**What this section is about:** Unseen circuits, what the results say, and where the model still fails.

I tested on two circuits never used for training: a different topology family (Symmetrical OTA) and an NMOS-input two-stage amplifier whose device polarities are flipped. A fixed hard spec on the Symmetrical circuit was not useful because random search, Latin hypercube and Bayesian optimization each found 0 of 300 passing designs; the spec may be unreachable, so it cannot separate "no transfer" from "impossible target". Instead, each goal was taken from a measured design and loosened slightly so it was known to be reachable. That gave 46 goals: 26 on the Symmetrical OTA and 20 on the NMOS circuit, with 60 simulations per goal.

![Three training circuits on one side, two unseen circuits on the other](/blog/images/aina_whole_story/exam.png)

| Held-out goals, 60 simulations each | Symmetrical OTA (26 goals) | NMOS-input (20 goals) | Total (46) | Reached within 15 simulations |
|---|---|---|---|---|
| Random valid moves | 16 | 5 | 21 | 8 |
| 4B after SFT + DAgger (v4) | 20 | 11 | 31 | 17 |
| 4B after SFT + DAgger + GRPO | 19 | 12 | 31 | **23** |
| Search expert, no cap (21 to 215 simulations per goal) | 23 | 12 | 35 | not measured |

![Goals reached on unseen circuits](/blog/images/aina_whole_story/heldout.png)

What the table says:

- **The taught model beats random.** v4 reached 31 goals against 21 for random, and 17 goals within 15 simulations against 8. On the 18 goals both reached, v4 was faster on 15, slower on 2 and tied on 1 (p = 0.002).
- **Reinforcement learning helped with speed, not reach.** Both trained versions reached 31 goals. Within 15 simulations, GRPO reached 23 against 17 for v4 (p = 0.03). But goal by goal, the paired faster/slower test was 14 versus 9 (p = 0.40), so the speed gain is not established there. On the NMOS circuit, the median on shared goals fell from 14 simulations to 7.5.
- **The slow teacher is still ahead overall.** It reached 35 goals with no budget cap, though the 4B model solved some goals the brute-force teacher missed after long searches.
- **Sizing is not solved.** The model still fails in two recognisable ways: it fixes one spec while another slips away, and it repeats a move on a knob already at its limit. The held-out runs also produced 9 false success claims, all rejected by the environment.

> **Follows:** from the exam: this is a model that searches with fewer wasted simulations, and the skill transfers to circuits it never saw. It is a helper for a designer, short of a replacement.

<a id="12-limits-and-what-i-would-do-next"></a>

## 12. Limits and what I would do next

**What we have so far:** A corrected result, a trained 4B model and a clear set of failures.

**What this section is about:** What I would not claim yet, and the concrete improvements I would make next.

| Limit today | Why it matters | Next step |
|---|---|---|
| Reasoning test has only 4 questions | Too small to measure general analog reasoning; every tested model failed anyway | Expand to a larger suite, add symbolic equation checks and test frontier reasoning models |
| Fine-tuned model was run with one seed | The result could partly be luck | Several seeds per model and circuit |
| Only 3 training circuits and 2 unseen circuits | Transfer to other analog circuits is untested | More topologies, including multi-stage circuits |
| Flat role labels, no wiring graph | Several mirrors or coupled biases look alike to the model | Pass a role-tagged connectivity graph (roles plus shared net names) |
| Failed runs are discarded from long-term memory | Loses what not to do: moves that stalled a run or hurt another spec | Keep negative lessons in a separate store from the trusted playbook |
| Teacher misses coupled pairs | Two moves that only help together are never tried if neither is in the top three | Search likely coupled pairs, or use a cheaper pair screen |
| Weak penalty for false success claims | Claims spiked during GRPO and on held-out goals | Stronger penalty and explicit feedback in the environment |
| GRPO improves speed, not goals | Reward may be too focused on the small budget | Harder goals, longer attempts, reward for reach as well |
| Earlier RL policies (Q-learning, PPO, goal-conditioned, hybrid) | They were trained or evaluated with the faulty measurements and were not retrained | Treat them as explored ideas, not evidence |
| No DPO or offline RL training run | Pair-generation code and notes existed, but no completed DPO run | Either run it properly or leave it out of claims |
| Simulation count, not wall-clock time | Fewer simulations need not mean faster design in practice | Measure wall-clock time end to end |
| Simulation only | No layout, no manufactured chip, no post-layout check | Layout and parasitic extraction would be a separate project |

> **Assumption:** I would fix the measurement harness and evaluation protocol before adding more training methods. A better score on a broken judge means nothing.
>
> **Follows:** from that order of work: the next useful gains are more seeds, more circuits and better feedback, not a new optimizer.

<a id="13-what-i-would-tell-past-me"></a>

## 13. What I would tell past me

**What we have so far:** The whole method, from the reasoning test and memory agent to the trained model.

**What this section is about:** The habits I would keep for the next project.

1. **Test the model's physics before trusting it to size.** The four-question test showed that fluent answers can hide a missing W/L or a reversed physical law. A reasoning benchmark is a cheap filter before a long project.
2. **Check the judge first.** A constant metric looks harmless until every "passing" design is re-checked. Re-simulate old winners when a measurement changes.
3. **Let the simulator write the answers**, and let the written reasons only describe them. Templates with checked numbers had zero invented measurements.
4. **Store transferable trade-offs, not coordinates.** A rule about which spec fights which transfers; a remembered width does not. Removing circuit-specific numbers made the playbook useful, but discarding failed runs threw away negative lessons.
5. **Lower loss is not a better designer.** A longer history cut validation loss and made the policy worse. Evaluate in the loop you actually care about.
6. **Imitation first, then coaching.** DAgger fixed the states the student created for itself, which plain copying never showed.
7. **Reward what you actually want.** A score after every move taught nothing new because the teacher already did that. Scoring the whole attempt changed behaviour.
8. **Test on reachable goals.** When a fixed spec may be impossible, "no transfer" and "impossible target" look identical.
9. **Keep the harness plain and testable.** No agent framework, one optimizer contract, offline mocks and saved histories made every bug findable.

<a id="14-interview-quick-reference"></a>

## 14. Interview quick reference

**What we have so far:** The full story, from the reasoning test and memory agent to the corrected results.

**What this section is about:** Short answers, exact numbers and boundaries to memorise before an interview.

<a id="the-30-second-pitch"></a>

### The 30-second pitch

> I worked on AINA, an open-source analog circuit sizing system. I started by testing whether small local language models understand circuit physics; a four-question Razavi-style benchmark showed none of them passed, even at 14B. So I built a ReAct agent around a 7B model with a dual-tier memory: a short-term move history and a transferable rule playbook. I caught a simulator bug that hardcoded phase margin and bandwidth, re-ran the earlier comparisons, and showed the corrected agent beat Bayesian optimization on a 15-simulation budget. Then I trained a 4B sizing model with SFT, DAgger and episode-level GRPO. On 46 goals across two circuits it had never seen, it reached 31 against 21 for random moves, and 23 within 15 simulations after GRPO against 8 for random. It is a sample-efficient helper, not solved analog design.

<a id="the-2-minute-walkthrough"></a>

### The 2-minute walkthrough

1. **Question and benchmark:** analog sizing is coupled, non-linear and expensive to evaluate. I wrote four qualitative physics questions from Razavi's textbook and tested local Qwen 2.5 models. None passed; 7B dropped W/L in the drain-current formula at both 4-bit and 8-bit, and 14B scored best but still made fatal errors.
2. **Harness:** one loop and one optimizer interface for random, Latin hypercube, Bayesian optimization and language model agents, all judged by ngspice-47 on SkyWater 130 nm with BSIM4 models. Plain Python, 191 tests, offline mock.
3. **First agent:** a ReAct loop with a 7B model, role-tagged netlist, short-term recent-move memory and a persistent playbook. The playbook is grown only from passing runs after the numbers are stripped out, using a three-layer view of analog knowledge: device physics, causal trade-offs, then procedures. Part 2 reported strong results for this design, including 50% yield and 53% less active width.
4. **Correction:** I found phase margin and bandwidth were constants for every design. I fixed the measurement path and re-simulated all 114 earlier reported-passing designs. Almost none survived; the earlier headline numbers were withdrawn. In the corrected 15-simulation comparison the 7B memory agent still beat Bayesian optimization, random and Latin hypercube.
5. **Teacher:** a simulator search nudges each size, refines the top three, and records the best strictly improving move as a training example. About 93,000 simulations gave 4,597 examples with template-written reasons that never invent a number.
6. **Student:** SFT of a 4B SLIC model made it reliable (3 of 3 runs, 100% valid moves). A longer history made it copy its own moves and claim false success. DAgger on its own states fixed that. Episode-level GRPO made it faster within 15 simulations without increasing goals reached.
7. **Exam and honesty:** two unseen circuits, reachable goals, small budgets, one seed for the fine-tuned model. Clear gains over random, limits stated plainly.

<a id="numbers-to-remember"></a>

### Numbers to remember

| Fact | Number |
|---|---|
| Reasoning test | 4 questions; Qwen 2.5 7B (4-bit) 0/4 passed, 10.0% score; 7B 8-bit 0/4, 12.5%; Math 7B 0/4, 5.0%; 14B 0/4, 38.8% |
| Fixed-spec circuit | Two-stage amplifier, 9 tunable sizes, six specs, 15 simulations per run, seeds 42/43/44 |
| Part 2 pre-fix claims (withdrawn) | Memory agent 15/30 passing (50%), 53% less active width than BO, transfer speed-up 7 to 5 simulations |
| 7B memory agent after fix | 3 of 3 runs passing, first pass at 5, 7 and 5 simulations; mean passing fraction 46.7% |
| Baselines after fix | Random 1 of 3 (first pass at 7), 2.2% mean; Latin hypercube 0 of 3; Bayesian optimization 0 of 3 |
| Bug constants | Phase margin 65°, bandwidth 8.5 MHz, returned for every design |
| Audit of earlier winners | 114 designs re-simulated; gain and CMRR reproduced; new failures were in PM or bandwidth |
| Measurement agreement after fix | Within 0.09% for bandwidth and 0.04° for phase margin on 10 random designs |
| Teacher data | 1,500 episodes, about 93,000 simulations, 4,597 examples (3,970 train) |
| Base 4B model on this process | 0 of 3 runs passing, 27% to 64% valid moves |
| SFT v2 | 3 of 3 runs passing (first pass 13, 3, 6), 100% valid moves, 0 false claims |
| Longer-history variant v3 | Lower validation loss (15%) but 2 of 3 runs passing and 12 false claims |
| DAgger v4 | Seed 42: first pass at simulation 5; 1 false claim, recovered next move |
| GRPO setup | 24 steps, about 4 hours, about $20; per-move reward gave no gain |
| Held-out goals (46 total) | Random 21; v4 31; v4 + GRPO 31; search expert 35 |
| Held-out within 15 simulations | Random 8; v4 17; v4 + GRPO 23 |
| GRPO versus v4 | 14 faster, 9 slower (p = 0.40); within-15 count 23 vs 17 (p = 0.03) |
| v4 versus random | 15 faster, 2 slower, 1 tie on 18 shared goals (p = 0.002) |
| Code tests | 191 unit tests, offline mock mode |

<a id="likely-questions-and-short-answers"></a>

### Likely questions and short answers

**Why not just use Bayesian optimization or RL from scratch?**
Black-box search ignores circuit physics and wastes simulations on unstable or invalid regions. At a 15-simulation budget on 9 coupled parameters, Bayesian optimization found no passing design, while the physics-guided agent found one in 5 to 7 simulations. With a large budget or a better kernel, Bayesian optimization can be strong; this project targets small budgets.

**What did your reasoning benchmark show?**
I wrote four Razavi-style qualitative questions and tested local Qwen 2.5 models. None passed any question. The 7B model dropped W/L from the drain-current formula at both 4-bit and 8-bit, so quantization was not the cause. A Math 7B model used area instead of aspect ratio. The 14B model scored highest (38.8%) but still failed all four, including a factor-of-2 error and reversed channel-length physics. It showed that general scale up to 14B is not enough and domain grounding is needed.

**Why did you add memory and a playbook instead of just a bigger prompt?**
A raw note like "keep W8 under 50 µm" is brittle when specs, load or topology change, and a small model cannot reconcile conflicting numeric rules. So I stored knowledge at the level that transfers: device physics, qualitative trade-offs between specs, and procedures. The playbook is distilled only from passing runs, with circuit-specific numbers removed, so it holds ideas rather than coordinates.

**What was wrong with the dual-tier memory results in Part 2?**
The design was not what failed; the measurement was. The simulator path returned constant phase margin and bandwidth values for every design, so those specs always passed. Once I fixed the measurement and re-simulated all earlier reported-passing designs, almost none survived. The 50% yield and 53% less width claims from Part 2 were withdrawn. The corrected comparison still favours the memory agent at 15 simulations, but with new numbers.

**What was the simulator bug and how did you catch it?**
The live simulator path never measured phase margin or bandwidth. It returned 65° and 8.5 MHz for every design, and those values passed the targets. After fixing the measurement to read both from the AC sweep, I re-simulated every design earlier runs had called feasible. Almost all failed on a spec that had been hardcoded as passed.

**How do you know the corrected measurements are right?**
I compared the new measured phase margin and bandwidth with ngspice's own measurement commands on ten random designs. They agreed within 0.04° and 0.09%. A metric that cannot be measured now counts as failed instead of silently passing.

**What was the agent architecture in Part 2, and what were its limits?**
A ReAct loop around a local 7B model: observe the measurements, reason in words, act with one size change, simulate again. Memory had two tiers: a short-term scratchpad of recent moves and a persistent transferable playbook, separated by a filter that keeps only successful runs and removes specific numbers. Prompt-level limits remained: coupling blindness (ping-ponging between two specs), credit assignment when two sizes move together, and missing physics reflexes. I handled some with hand-written compensatory directives, but that does not scale to more complex circuits.

**Why make your own teacher instead of asking a larger model?**
A larger model would give guesses. The search expert tries moves in the real simulator, so every training label was actually checked. Its written reasons are filled from templates and may contain no number that is not in the prompt, so they cannot invent a measurement.

**Why did a longer history make the model worse?**
The training examples came from a teacher that only makes improving moves and always stops at a real success. The longer-history model learned to copy the most recent move, and after a rejected success claim it repeated the claim because it had never seen a correction. Validation loss improved, but closed-loop performance got worse.

**What is DAgger and what did it add?**
It runs the student, finds the states its own mistakes create, and asks the teacher to label those states too. I collected 238 new examples from 40 episodes of the longer-history model, including 17 right after a rejected success claim, and added explicit rejection feedback. On seed 42 this cut the first passing simulation from 13 to 5 and left one false claim, which the model fixed immediately.

**Why did per-move reward fail and episode reward work?**
The supervised model already copied a greedy teacher that picks the best one-step move, so a per-move reward added nothing. Scoring the whole episode rewards reaching the goal in fewer simulations, which the one-step teacher cannot express. That change made the model slightly faster, though it did not reach more goals.

**How did you test generalization?**
On two circuits never used in training: a Symmetrical OTA and a polarity-flipped NMOS-input two-stage amplifier. Because a fixed Symmetrical spec looked unreachable, I evaluated on goals taken from measured designs and loosened slightly, so every goal was known reachable. Random, trained models and the search expert all got the same 60-simulation budget.

**What are the biggest limitations?**
The reasoning benchmark has only four questions; the fine-tuned model has one seed and two unseen circuits; the teacher misses coupled pairs; role labels drop wiring structure; failed runs are thrown away from long-term memory; the false-claim penalty is weak; and the result is simulation count, not measured wall-clock time or silicon.

**What would you do with another month?**
Run more seeds and circuits, expand the reasoning test and add symbolic equation checks, pass a role-tagged wiring graph instead of flat labels, keep negative lessons from failed runs, search coupled pairs in the teacher, strengthen the false-claim penalty, and train on more topologies. I would fix measurement and evaluation before adding new methods.

<a id="claims-you-can-and-cannot-make"></a>

### Claims you can and cannot make

| You can say | You should not say |
|---|---|
| On a four-question Razavi-style test, local Qwen 2.5 models up to 14B failed all questions, with 14B scoring best at 38.8% | 14B models cannot do any analog reasoning |
| Built a ReAct agent with dual-tier memory and distilled transferable rules | The Part 2 memory numbers (50% yield, 53% less width, faster transfer) still hold |
| Corrected measurements show the 7B memory agent beating random, LHS and BO on a 15-simulation fixed-spec test | Bayesian optimization is bad in general |
| Fine-tuned 4B model beats random on 46 reachable goals across two unseen circuits | It works on analog circuits in general |
| GRPO reaches more goals within 15 simulations (23 vs 17) | GRPO reaches more goals overall (both reached 31) |
| GRPO was faster on the within-15 count | GRPO was reliably faster goal by goal (paired test p = 0.40) |
| A released 4B model was fine-tuned and trained with GRPO | I built a 4B model from scratch |
| Corrected results come from live ngspice on SkyWater 130 nm | A chip was manufactured, laid out or tested on silicon |
| Promising result on one seed and two unseen circuits | Proven, state of the art, or solved analog sizing |

<a id="mini-glossary"></a>

### Mini glossary

| Term | Plain meaning |
|---|---|
| Op-amp | A building block that amplifies a small voltage difference |
| Spec | A target the circuit must meet, such as gain, phase margin or power |
| Netlist | A text list of circuit parts and the wires between them |
| ngspice | An open circuit simulator that calculates how a circuit behaves |
| SkyWater 130 nm / SKY130 | An open chip-making process and transistor model set used for simulation |
| BSIM4 | The standard advanced transistor model equations, tuned per foundry process |
| LOADBench | A public benchmark of analog design tasks; I used its inverse sizing task |
| Razavi-Bench / Razavi-style test | Questions checking qualitative analog circuit reasoning; my custom diagnostic had four questions |
| ReAct | A loop where the model observes, reasons, acts, then observes the result |
| Dual-tier memory | Short-term moves for the current run plus a persistent rule playbook for across runs |
| Episodic overfitting | Memorising numbers or moves from one run that do not transfer to another circuit or spec |
| Coupling blindness | Fixing one spec, breaking another, and bouncing back without seeing the link |
| SFT | Supervised fine-tuning: training a model to copy correct examples |
| LoRA | A light fine-tuning method that trains a small add-on instead of all weights |
| DAgger | Collecting new examples from states the student reaches on its own, including its mistakes |
| GRPO | A reinforcement learning method that compares several attempts at the same task |
| Held-out circuit | A circuit never seen during training, used as the exam |
