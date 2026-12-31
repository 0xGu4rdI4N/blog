'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
    const pathname = usePathname();

    const navItems = [
        { name: 'Home', path: '/' },
        { name: 'Writings', path: '/writings' },
        { name: 'Research', path: '/research' },
        { name: 'Vision', path: '/vision' },
        { name: 'Notes', path: '/notes' },
        { name: 'Labs', path: '/labs' },
        { name: 'Extras', path: '/extras' },
    ];

    return (
        <nav className="w-full py-8 bg-transparent">
            <div className="max-w-2xl mx-auto px-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                {navItems.map((item) => {
                    const isActive = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path));

                    return (
                        <Link
                            key={item.path}
                            href={item.path}
                            className={`text-base transition-colors ${isActive
                                ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'text-emerald-500 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300'
                                }`}
                        >
                            {item.name}
                        </Link>
                    );
                })}
                <ThemeToggle />
            </div>
        </nav>
    );
}
