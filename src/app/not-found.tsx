'use client' // Error components must be Client Components
import '@/assets/styles/global.scss'

export default function NotFound() {
  return (
    <div className='p-3 flex items-center flex-col'>
      <div className="hit-the-floor text-slate-800 dark:text-slate-100">
        404
      </div>

      <p>你来到了没有知识的荒原</p>

      <style global jsx>
        {`
          .hit-the-floor {
            font-size: 12em;
            font-weight: bold;
            font-family: Helvetica;
            /* 原来的多层灰色阴影是为浅底深字调的，暗色下会糊成一片，改成与底色无关的柔和投影 */
            text-shadow: 0 1px 0 rgba(0, 0, 0, 0.12), 0 6px 18px rgba(0, 0, 0, 0.18);
          }
        `}
      </style>

    </div >
  )
}

