'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(date) {
    const [year, month, day] = date.split('-');
    return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`;
}

export default function BlogArchive({ posts }) {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredPosts = useMemo(() => {
        if (!searchQuery) return posts;
        const lowerQ = searchQuery.toLowerCase();
        return posts.filter(post =>
            post.title.toLowerCase().includes(lowerQ) ||
            (post.tags && post.tags.some(tag => tag.toLowerCase().includes(lowerQ))) ||
            (post.type && post.type.toLowerCase().includes(lowerQ)) ||
            (post.excerpt && post.excerpt.toLowerCase().includes(lowerQ))
        );
    }, [searchQuery, posts]);

    return (
        <>
            <div className="mb-6 relative">
                <div className="absolute inset-y-0 left-0 flex items-center pointer-events-none">
                    <Search className="text-slate-500" size={18} />
                </div>
                <input
                    type="text"
                    placeholder="Search by title, tag, or keyword..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-2 py-2 border-b bg-transparent outline-none border-emerald-200 dark:border-neutral-800 text-slate-900 dark:text-slate-200 focus:border-emerald-500"
                />
            </div>

            <ol className="space-y-5">
                {filteredPosts.map(post => (
                    <li key={post.id}>
                        <Link href={`/writings/${post.id}`} className="group grid gap-x-5 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
                            <span className="text-sm text-slate-500 sm:text-right sm:border-r sm:pr-4 border-emerald-200 dark:border-neutral-800">
                                {formatDate(post.date)}
                            </span>
                            <span className="min-w-0">
                                <span className="block text-lg font-bold leading-snug text-emerald-700 dark:text-emerald-300 group-hover:underline">
                                    {post.title}
                                </span>
                                {post.excerpt && (
                                    <span className="block truncate italic text-slate-600 dark:text-slate-400">
                                        {post.excerpt}
                                    </span>
                                )}
                            </span>
                        </Link>
                    </li>
                ))}
            </ol>
        </>
    );
}
