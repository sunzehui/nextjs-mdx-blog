import Link from "next/link";

export default function Header() {
  return <>
    <div className="pt-9 pb-5 px-4 flex flex-col justify-center items-start blog-container mx-auto">
      <div className="justify-start items-start gap-[20px] inline-flex text-sm font-normal leading-relaxed">
        <Link href={`/post`}>
          文章
        </Link>
        <Link href="/archives">归档</Link>
        <Link href={'/tags'}>标签</Link>
        <Link href="/links">友链</Link>
        <Link href="/about">关于</Link>
      </div>
    </div>
  </>
}
