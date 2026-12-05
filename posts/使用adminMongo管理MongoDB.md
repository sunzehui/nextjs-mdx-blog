---
title: 使用adminMongo管理MongoDB
date: 2021-10-29 00:00:00
tags:
  - nodejs
desc: 为了更方便地使用MongoDB，我在网上搜索到了一款 adminMongo，离优雅更进一步！
---

为了更方便地使用MongoDB，我在网上搜索到了一款 adminMongo，离优雅更进一步！

## 安装MongoDB

我肯定不会装在本机的，装在本机的话只能内网穿透才能发布到网上，不如干脆部署到我那腾讯云学生机上。

参考了这篇文章：

[Linux Centos 7安装MongoDB（简单！详细！） - 掘金 (juejin.cn)](https://juejin.cn/post/6844903828811153421)

不得不说，掘金的大佬好多，百度到的CSDN、博客园之类的好多都有各种各样的问题，说不明白。

## 操作MongoDB

起初我想配合 TypeORM 直接上手来着，TypeORM 的文档上写着支持 MongoDB（实验性）。

没当回事的我一顿操作，各种报错，都是写内部的源码错误，找不到属性之类的，没办法。。

![5B988A2D691ED4EC577FF997EF69A7CD](使用adminMongo管理MongoDB/5B988A2D691ED4EC577FF997EF69A7CD.png)

然后我就准备老老实实地找个管理工具好了。

## 安装 adminMongo

Git 仓库：[mrvautin/adminMongo: adminMongo is a Web based user interface (GUI) to handle all your MongoDB connections/databases needs. (github.com)](https://github.com/mrvautin/adminMongo)

clone 下来之后发现还是个 electron 项目，编译Linux版本，貌似只有32位版的，直接跑算了。

```bash
yarn && yarn start
```

打开之后一看这界面，难受。。

![image-20211029120700435](使用adminMongo管理MongoDB/image-20211029120700435.png)

没有登陆之前不应该显示这个导航条的，在登录的样式表中给他隐藏掉

```html
<!-- views/login.hbs -->
<style>
  #main {width: 100%;}
  #main > .navbar {display: none;}
</style>
```

Ok！ 问题解决了。

## 效果

![image-20211029131940236](使用adminMongo管理MongoDB/image-20211029131940236.png)

![登陆后的界面](使用adminMongo管理MongoDB/image-20211029132021518.png)

![管理数据库界面](使用adminMongo管理MongoDB/image-20211029132705019.png)

网址：[adminMongo (foggy.shop)](http://foggy.shop:4321/app/login)

没密码是打不开的哈哈哈哈哈
