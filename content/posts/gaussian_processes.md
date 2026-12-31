---
title: 'What was the temperature at 3 pm? a simple example of Gaussian processes'
date: '2026-12-28'
readTime: '10 min'
type: 'fundamental'
tags: ['gaussian processes', 'kernels', 'uncertainty quantification', 'bayesian inference']
excerpt: 'A Gaussian process guesses an unknown curve from a few points, and also tells you how unsure it is at every point. We follow one example from start to end: the temperature over one day. The readings are made up for illustration.'
---

**TL;DR:** A Gaussian process guesses an unknown curve from a few points and says how unsure it is at every point. With five made-up temperature readings and the settings we chose, it puts 3 pm at 27.0 °C with variance 5.9. Those settings are assumptions, and the band holds only as well as they do.

A **Gaussian process** (GP) guesses an unknown curve from a few points, and also tells you how unsure it is at every point.

You need school algebra and a little patience. We follow one example from start to end: the temperature over one day. **The readings are made up for illustration.**

| Hour | 6 | 9 | 12 | 18 | 21 |
|---|---|---|---|---|---|
| Temperature (°C) | 16 | 21 | 27 | 24 | 20 |

![Many temperature curves that fit five readings, and the values they give at 3 pm](/blog/images/gaussian_processes/many-curves.gif)

*Each thin line is one possible day. They agree closely near the readings and spread out between them. The bars on the right count what the lines say for 3 pm, up to 200 of them (only the first 40 are drawn).*

**Reading guide**

- **Assumption:** something we chose. You could choose differently.
- **Follows:** what the maths gives once the choices are made.

### The assumptions, all in one place

| What we assume | Our choice |
|---|---|
| The readings | made up for this example |
| Temperatures at any set of moments | form a joint bell curve |
| Mean before any readings | 21.6 °C at every hour |
| Variance before any readings | 25 at every hour |
| How two moments are linked | closer means more linked (squared exponential rule) |
| Length scale (roughly how long the temperature stays similar) | 3 hours |
| Thermometer error | bell-shaped, mean 0, variance 0.25, separate for each reading |
| In the one-reading example only | the reading is exact |
| In section 1 only (a test we reject) | the day follows a straight line |

## 1. The problem

**What we have so far:** five readings and no value for 3 pm.

**What this section is about:** why drawing a line is not enough.

:::pink
**Assumption:** a straight line is one choice of shape. We try it to see where it fails.
:::

![A straight line through the readings](/blog/images/gaussian_processes/straight-line.png)

The line says about 22 °C at 3 pm, although it was 27 °C at noon and 24 °C at 6 pm. Any error range it reports also takes for granted that the truth is a straight line.

We want a method that does not force one shape, and that admits doubt where there is no data. So we need a way to write down an uncertain number.

## 2. One uncertain number, then two

**What we have so far:** we want a guess for 3 pm, together with how unsure it is.

**What this section is about:** bell curves, and how learning one number changes our guess about another.

A **bell curve** (also called a **Gaussian**) describes an uncertain number with two values:

- **mean:** the best guess
- **variance:** how spread out the possible values are. Small means fairly sure, large means not sure.

About 95% of values lie within mean ± 2 × √variance.

Now take two uncertain numbers, A and B. **Correlation** (r) says how strongly they move together, from −1 to 1. At 0 they are unrelated. At 1 they are perfectly in step.

:::pink
**Assumption:** A and B form a joint bell curve, a tilted oval cloud of possible pairs.
:::

![Knowing A narrows the guess for B](/blog/images/gaussian_processes/two-variables.png)

Suppose A and B each have mean 0 and variance 1, and r = 0.8. We learn that A = 2. Then:

| | Mean of B | Variance of B |
|---|---|---|
| Before knowing A | 0 | 1 |
| After A = 2 | 0.8 × 2 = **1.6** | 1 − 0.8² = **0.36** |
So in a joint distribution where there is some correlation, any amount of prior information actually reduces the variance of the posterior of the variable (B here).
:::note
**Follows:** for a joint bell curve with these means and variances, the new mean is r × A and the new variance is 1 − r².
:::

These two short formulas work **only** when A and B each start with mean 0 and variance 1. Temperatures do not, so section 4 adjusts them.

The guess moved towards what we saw, and we became more sure. This update is called **conditioning**. It is the engine of the whole method. Next we point it at temperatures.

## 3. From two numbers to a whole day

**What we have so far:** if two uncertain numbers are linked, learning one updates the other. Here "uncertain number" just means that it has a probability distribution and is not a deterministic single number. 

**What this section is about:** treating every moment of the day as one of those numbers.

Give **every** moment its own uncertain temperature. Then decide two things:

1. a **mean** for every moment
2. a rule for each moment's **variance** and how strongly any two moments are **linked**

:::pink
**Assumption:** for this particular example every moment has mean 21.6 °C and variance 25. The 21.6 is the average of our readings. That is a shortcut: a stricter approach would use past knowledge of the season.
:::

:::pink
**Assumption:** the closer two moments are, the more strongly they are linked.
:::

| Gap between two moments | Correlation r under our rule (section 5) |
|---|---|
| 1 hour | 0.95 |
| 3 hours | 0.61 |
| 6 hours | 0.14 |

> **Definition:** a Gaussian process is a collection of uncertain numbers (here, one per moment) where any handful of them together follows a joint bell curve.

Draw all those numbers at once and you get one possible day, a whole curve. Before reading any thermometer, many days are possible. This is called the **prior**:

![Possible days before any readings](/blog/images/gaussian_processes/prior.png)

The shaded range, 11.6 to 31.6 °C, holds about 95% of the possibilities at each hour. The curves are smooth because neighbouring moments are strongly linked. Now let the readings in.

## 4. Learning from readings

**What we have so far:** a prior over whole days: mean 21.6, variance 25, and linked neighbours.

**What this section is about:** updating it, first with one reading and then with all five.

### One reading, by hand

Use only the noon reading of 27 °C. We measured noon (that is A) and want 3 pm (that is B). They are 3 hours apart, so r = 0.607.

:::pink
**Assumption:** for this example only, the reading is exact.
:::

Temperatures do not have mean 0 and variance 1. Both moments share the same mean (21.6) and variance (25), so section 2's update becomes:

```
new mean     = mean + r × (reading − mean)
new variance = variance × (1 − r²)
```

1. **Surprise at noon:** 27 − 21.6 = 5.4
2. **New mean at 3 pm:** 21.6 + 0.607 × 5.4 = **24.9 °C**
3. **New variance:** 25 × (1 − 0.607²) = **15.8**

:::note
**Follows:** one warm reading pulls the 3 pm guess up, and shrinks the variance from 25 to 15.8.
:::

### All five readings

:::pink
**Assumption:** the thermometer is not perfect. Its error has variance 0.25, typically about half a degree. We picked this value.
:::

The idea stays the same: start at the average, then add each reading's surprise times a weight. The weights also account for readings that tell us overlapping things.

![Possible days after five readings](/blog/images/gaussian_processes/posterior.png)

This updated picture is called the **posterior**. The black line is the new mean. The band is the 95% range: narrow near readings, wide far from them.

![The temperature at 3 pm before and after the readings](/blog/images/gaussian_processes/one-moment.png)

:::note
**Follows:** at 3 pm the mean is **27.0 °C** and the variance **5.9**, so roughly 22 to 32 °C.
:::
In a very simple form, for the points where we had the readings, our predictions were highly certain. Whereas in the regions where we had no measured data nearby, there was more uncertainty and thus higher variance.
The band describes the true temperature. A new thermometer reading would scatter a little more, because it adds its own error.

We have been using a linking rule and weights without showing them. Here they are.

## 5. The rule that links moments

**What we have so far:** the posterior comes from the prior, the links between moments and the readings.

**What this section is about:** the formula for the links, and for the update.

A **kernel** is a rule that says how strongly the values at two inputs are linked. A common one is the **squared exponential**:

```
k(t1, t2) = v × exp( −(t1 − t2)² / (2 × L²) )
```

- **v** is the variance before any readings.
- **L** is the **length scale**: roughly how long the temperature stays similar.
- The `exp(...)` part is the correlation r. Times v, it gives the **covariance** (correlation scaled by variance).

:::pink
**Assumption:** this formula, v = 25 and L = 3 are our choices. The data did not hand them to us.
:::

With many readings, single numbers become tables of numbers (**matrices**):

```
mean     = m + K* · (K + n·I)⁻¹ · (y − m)
variance = K** − K* · (K + n·I)⁻¹ · K*ᵀ
```

| Symbol | Meaning |
|---|---|
| y, m | the readings, and the mean before them (21.6) |
| K | kernel between every pair of readings |
| K* | kernel between the new moment and each reading |
| K** | kernel of the new moment with itself (v) |
| n | thermometer noise variance (0.25) |
| I | identity matrix, so n is added only on the diagonal |
| ⁻¹, ᵀ | matrix inverse ("divide by"), and swap rows with columns |

The part `K* · (K + n·I)⁻¹` is the list of weights. At 3 pm, for hours 6, 9, 12, 18 and 21, they are 0.16, −0.41, 0.74, 0.67 and −0.28. Yes, a weight can be negative.

:::note
**Follows:** the variance formula never uses y. With the settings fixed, *where* you measured decides how sure you are, not *what* you measured.
:::

Everything now hangs on the settings, so how should we pick them?

## 6. Choosing the settings

**What we have so far:** a working method with three hand-picked numbers: v, L and the noise. These are called **hyperparameters**.

**What this section is about:** what they change, and how a computer can choose them.

![Effect of the length scale](/blog/images/gaussian_processes/length-scale.png)

- **L too small:** each reading only informs its close surroundings.
- **L too large:** very smooth and very confident. It can be confidently wrong: with L = 10, the guess at noon is 25.7 °C although we read 27, and at hour 0 it says about 8 °C with a narrow range (4.4 to 12.0).

**A narrow band is only as trustworthy as the settings behind it.**

A computer usually picks the settings by maximising the **marginal likelihood**, a score for how probable the readings are under those settings. In Python, scikit-learn does this for you:

```python
import numpy as np
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, ConstantKernel

hours = np.array([[6.], [9.], [12.], [18.], [21.]])
temps = np.array([16., 21., 27., 24., 20.])

kernel = ConstantKernel(25.0) * RBF(length_scale=3.0)      # starting guesses
gp = GaussianProcessRegressor(kernel=kernel, alpha=0.25,   # noise variance, kept fixed
                              n_restarts_optimizer=5, random_state=0)
gp.fit(hours, temps - temps.mean())

mean, sd = gp.predict([[15.]], return_std=True)
print(gp.kernel_)
print(f"3 pm: mean {mean[0] + temps.mean():.1f}, variance {sd[0]**2:.1f}")
```

Three lines need a word:

- `temps - temps.mean()` shifts the readings so their average is 0, which the library expects here. We add the average back at the end.
- `n_restarts_optimizer=5` makes the search try 5 more starting points, so it is less likely to settle on a poor answer.
- `sd` is the square root of the variance, so `sd[0]**2` turns it back into variance.

It chooses L of about 4.8 hours instead of 3, and says 27.8 °C with variance 0.6 at 3 pm. That is far more confident than our 27.0 with variance 5.9.

Which is right? Five readings are too few to tell. The library tunes numbers inside your model; the choice of model is still yours.

The kernel type matters too. **Matérn** is another family of kernels, and its number (3/2 or 5/2) sets how smooth the curves are. With v = 25, L = 3 and noise 0.25:

| Kernel | Character of its curves | Mean at 3 pm (°C) | Variance |
|---|---|---|---|
| Squared exponential | very smooth | 27.0 | 5.9 |
| Matérn 5/2 | somewhat rougher | 25.9 | 12.2 |
| Matérn 3/2 | rougher still | 25.4 | 14.4 |

Time to run it yourself.

## 7. Try it

**What we have so far:** the idea, the formulas and the settings.

**What this section is about:** the whole method in a few lines, using only NumPy (a Python maths library).

```python
import numpy as np

hours = np.array([6., 9., 12., 18., 21.])
temps = np.array([16., 21., 27., 24., 20.])

def kernel(a, b, L=3.0, v=25.0):
    return v * np.exp(-(a[:, None] - b[None, :])**2 / (2 * L**2))

def predict(t, L=3.0, n=0.25):
    m = temps.mean()
    K = kernel(hours, hours, L) + n * np.eye(len(hours))
    Ks = kernel(t, hours, L)                      # K* above
    mean = m + Ks @ np.linalg.solve(K, temps - m)
    var = np.diag(kernel(t, t, L) - Ks @ np.linalg.solve(K, Ks.T))
    return mean, var

mean, var = predict(np.array([15.]))
print(f"3 pm: mean {mean[0]:.1f}, variance {var[0]:.1f}")   # 27.0 and 5.9
```

(Some Macs print harmless `RuntimeWarning` messages here.)

Guess first, then run: what happens at 3 pm if the noise variance `n` is 25 instead of 0.25? (Answer at the end.)

## 8. When to be careful

**What we have so far:** a working Gaussian process.

**What this section is about:** where it can let you down.

- **Lots of data is slow:** for the exact method, ten times the readings means about a thousand times the work.
- **The kernel shapes the answer:** a smooth kernel handles sudden jumps badly.
- **Far from the data:** with this kernel, the guess drifts back to the average.
- **It only knows what you tell it:** ours does not know that days repeat. A **periodic** kernel can say so.
- **The band is not a guarantee:** it holds only as well as the assumptions do.

And one common mix-up: "Gaussian" does not mean the curve is bell-shaped. The bell curve describes our uncertainty about the height at each moment.

## Where to go next

**What we have so far:** you can say what a GP is, update it with readings and question its settings.

**What this section is about:** good things to read next.

1. [A Visual Exploration of Gaussian Processes](https://distill.pub/2019/visual-exploration-gaussian-processes/) (Görtler, Kehlbeck and Deussen, Distill, 2019): interactive pictures.
2. [Gaussian Processes for Machine Learning, chapter 2](https://gaussianprocess.org/gpml/chapters/RW2.pdf) (Rasmussen and Williams): the formulas, properly derived.
3. [Chapter 5 of the same book](https://gaussianprocess.org/gpml/chapters/RW5.pdf): choosing settings.
4. [The Kernel Cookbook](https://www.cs.toronto.edu/~duvenaud/cookbook/) (David Duvenaud): choosing and combining kernels.

*Answer to "Try it": about 24.0 °C with variance 16.3. A noisy thermometer is trusted less, so the guess moves back towards the average.*
