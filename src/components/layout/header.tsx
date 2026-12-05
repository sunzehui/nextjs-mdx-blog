import Link from "next/link";
import ThemeToggle from "./theme-toggle";
import Search from "./search";

export default function Header() {
  return <>
    <div className="pt-9 pb-5 px-4 flex justify-between items-center gap-4 blog-container mx-auto">
      <nav aria-label="主导航" className="justify-start items-start gap-[20px] inline-flex text-sm font-normal leading-relaxed">
        <Link href={`/post`}>
          文章
        </Link>
        <Link href="/archives">归档</Link>
        <Link href={'/tags'}>标签</Link>
        <Link href="/links">友链</Link>
        <Link href="/about">关于</Link>
      </nav>
      <div className="flex items-center gap-3">
        <Search />
        <ThemeToggle />
      </div>
    </div>
  </>
}
