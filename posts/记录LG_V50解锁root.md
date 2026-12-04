---
title: 记录LG_V50解锁root
date: 2021-06-04 00:00:00
tags:
  - 手机
desc: 刚买没几天的LGV 50用起来动画掉帧，充电奇慢，对于用了这么久的V40极客用户怎么忍受得了！
---

刚买没几天的LGV 50用起来动画掉帧，充电奇慢，对于用了这么久的V40极客用户怎么忍受得了！

翻开群里大佬给的教程，密密麻麻，各种型号鳞次栉比，我一瞬间有种想花钱找哥哥帮忙远程的冲动，但又想了想远程的大哥连后缀名都不会改的操作之后，我准备自己慢慢啃啃试试。下面记录一下我的刷机过程。

我是根据这个教程刷的：

[![](https://bbs.lge.fun/view/img/favicon.ico)LG G8&V50解锁BootLoader教程-855板块-LG社区https://bbs.lge.fun/thread-155.htm](https://bbs.lge.fun/thread-155.htm)

## 操作

首先把第一步要用到的工具，文件下载下来，接下来查到我的版本是20z，要降级到20m。下载对应的20m的kdz，手机进入Download模式，音量上键然后插入电脑usb，LGUP选上kdz，start。进入系统看到版本是20m了，继续，把解临时root的脚本用adb传到手机里，在手机打开，一阵字母刷屏后，成功获取到临时root

第二步解锁bl，各种文件下载下来，去开发者选项打开oem解锁，刷入工程机的fastboot，刷完后退出，手动重启进入到了fastboot界面，重启一下fastboot，电脑输入解锁命令，手机音量键选择解锁，之后再把原来的fastboot刷回去，格式化data，现在不要动继续

第三步root，下载magisk的img文件，使用fastboot刷进a,b两个分区，重启。

进入到了系统内，装上面具软件，把面具.zip扔进手机，面具里安装模块那里把他刷上，ok

完成！

后来又根据酷安机友的帖子刷上了各种模块，现在充电速度各方面都还不错

![充电速度.jpg](记录LG_V50解锁root/充电速度.jpg)

[![](https://www.coolapk.com/favicon.ico)关于LG V50的内存与续航优化总结（更改版） 来自 汝抗品如柜 - 酷安https://www.coolapk.com/feed/26226083?shareKey=NTJlMjA3ZDcwY2IwNjBiOTg5ZWU~&shareUid=1791843&shareFrom=com.coolapk.market_11.2.3](https://www.coolapk.com/feed/26226083?shareKey=NTJlMjA3ZDcwY2IwNjBiOTg5ZWU~&shareUid=1791843&shareFrom=com.coolapk.market_11.2.3)

## 总结

主要是大佬教程写得好，我全照着教程走的，省了30块钱，谢谢大佬，链接附在下面

谢谢各位网友无私分享，互联网因你们更精彩。

> [Rainy_White (lge.fun)](https://bbs.lge.fun/user-291.htm)

> [关于LG V50的内存与续航优化总结（更改版） 来自 汝抗品如柜 - 酷安 (coolapk.com)](https://www.coolapk.com/feed/26226083?shareKey=NTJlMjA3ZDcwY2IwNjBiOTg5ZWU~&shareUid=1791843&shareFrom=com.coolapk.market_11.2.3)
