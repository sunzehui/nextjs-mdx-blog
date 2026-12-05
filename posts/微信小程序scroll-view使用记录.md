---
title: 微信小程序scroll-view使用记录
date: 2021-05-22 00:00:00
tags:
  - 踩坑记录
  - 微信小程序
desc: scroll-view真的好多坑啊，当时卡了一两天，突然觉得应该记录一下
---

scroll-view真的好多坑啊，当时卡了一两天，突然觉得应该记录一下

- scroll-view一定要有个固定的高度，不然滑动不生效，也监听不到滚动事件，不要妄想靠子元素撑开，建议直接占满屏幕，height:100vh

  ![scroll-view 没设固定高度时滑不动](微信小程序scroll-view使用记录/1.png)

因为我下面有固定的提交订单栏，脱离文档流了，解决方法就是给scroll-view多添加点padding-bottom

- 还有就是滚动到最下面的时候，上面的bar也被划走了，如图：

![滑到底部后顶部栏被一起划走](微信小程序scroll-view使用记录/2.png)

这是因为小程序整个页面也有个滚动，scroll-view滚动完了就滚动整个页面了，这时候给当前页面的配置文件.json添加一句：

```json
{
    "disableScroll": true
}
```

成功解决：

![加上 disableScroll 后页面滚动正常](微信小程序scroll-view使用记录/3.png)
