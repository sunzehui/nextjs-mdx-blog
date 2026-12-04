export interface FriendLink {
  name: string
  description: string
  link: string
  avatar: string
}

/** 数据来自 hexo 的 source/_data/links.yml，头像已随同步脚本复制到 public/assert/images */
export const FRIEND_LINKS: FriendLink[] = [
  {
    name: '江霁月的私人小屋',
    description: '我大哥是黑客！',
    link: 'https://www.jiangjiyue.com/',
    avatar: '/assert/images/jjy.jpg'
  },
  {
    name: 'Hygge个人博客',
    description: '热爱技术的好同学',
    link: 'https://blog.lisok.cn/',
    avatar: '/assert/images/hygge.jpg'
  }
]
