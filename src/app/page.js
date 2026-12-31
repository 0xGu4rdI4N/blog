import Link from 'next/link';
import { getSortedPostsData } from '../lib/posts';
import { PUBLICATIONS, EXPERIENCES } from '../lib/data';

const INTERESTS = ["Chip Design", "Agents", "Drug Discovery", "Interpretability", "Protein Design", "Geometric Deep Learning", "Physics induced Models"];
const H2 = "text-lg font-bold mb-3 mt-6 pb-1 border-b border-emerald-200 dark:border-neutral-800 text-black dark:text-white";

export default function Home() {
    const recentPosts = getSortedPostsData().slice(0, 6);

    return (
        <div className="preprint px-5 sm:px-16 pt-2 pb-10 text-[17px] leading-normal">
            <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7 text-center sm:text-left">
                <img src="/blog/images/PORTRAIT.png" alt="Raunak" className="w-44 shrink-0" />
                <header>
                    <h1 className="text-3xl sm:text-4xl font-semibold leading-tight">
                        Raunak: exploring AI and Biology, with physics in the loop
                    </h1>
                    <p className="mt-3 text-xl">Raunak</p>
                    <p className="italic">Undergraduate @IITR</p>
                    <p className="mt-2 flex flex-wrap justify-center sm:justify-start gap-x-4 text-emerald-600 dark:text-emerald-400">
                        <a href="https://x.com/Gu4rd_I4N" className="hover:underline">x (twitter)</a>
                        <a href="mailto:raunak0831@gmail.com" className="hover:underline">email</a>
                        <a href="/blog/cv.pdf" className="hover:underline">cv</a>
                        <a href="https://github.com/0xGu4rdI4N" className="hover:underline">github</a>
                        <a href="https://www.linkedin.com/in/raunak-kumar" className="hover:underline">linkedin</a>
                    </p>
                </header>
            </div>

            <p className="mt-6 py-4 border-y border-stone-900 dark:border-stone-200 sm:text-justify">
                <b>Abstract.</b> I&apos;m interested in <strong>AI4Science</strong>, particularly cell dynamics and its impact on aging and therapy. I am also pretty excited about agentic workflows, grounded in actual physics, to speed up analog design. I believe the next gen models should be blended with core scientific theories and be physics-informed by inducing inductive biases from heuristics learnt over time.
            </p>

            <section>
                <h2 className={H2}>1&emsp;Recent writing</h2>
                <ol className="list-decimal pl-7 space-y-1">
                    {recentPosts.map((post) => (
                        <li key={post.id}>
                            <Link href={`/writings/${post.id}`} className="hover:underline hover:text-emerald-600 dark:hover:text-emerald-400">{post.title}</Link>. <i>{post.date}</i>.
                        </li>
                    ))}
                </ol>
                <p className="mt-2">
                    <Link href="/writings" className="text-emerald-600 dark:text-emerald-400 hover:underline">All writings →</Link>
                </p>
            </section>

            <section className="sm:text-justify">
                <h2 className={H2}>2&emsp;Publications</h2>
                {PUBLICATIONS.map((paper) => (
                    <p key={paper.title} className="mb-3">
                        <a href={paper.link} target="_blank" rel="noopener noreferrer" className="font-bold hover:underline">{paper.title}</a>.{' '}
                        {paper.authors}. <i>{paper.venue}</i>. {paper.desc}
                    </p>
                ))}

                <h2 className={H2}>3&emsp;Experience</h2>
                {EXPERIENCES.map((exp) => (
                    <p key={exp.role} className="mb-3">
                        <b>{exp.role}</b>,{' '}
                        {exp.link ? <a href={exp.link} target="_blank" rel="noopener noreferrer" className="hover:underline">{exp.org}</a> : exp.org}{' '}
                        <i>({exp.period})</i>. <i>{exp.project}.</i> {exp.desc}{exp.highlight && <> <b>{exp.highlight}.</b></>}
                    </p>
                ))}

                <h2 className={H2}>4&emsp;Current work</h2>
                <p className="mb-2">
                    <b><Link href="/writings/aina_part_0" className="hover:underline">AINA</Link>.</b> Autonomous agent for analog circuit design and sizing.
                </p>
                <p className="mb-2"><b>Subtomogram Alignment.</b> New mathematical formulation for template free alignment.</p>

                <h2 className={H2}>5&emsp;Things I find cool</h2>
                <p>{[...INTERESTS, "Colors"].join(' · ')}</p>
            </section>

            <footer className="mt-8 text-center italic">“If I have seen further, it is by standing on the shoulders of giants.”</footer>
        </div>
    );
}
