---
title: 解决macOS不支持node-sass的报错
date: 2021-10-08 00:00:00
tags:
  - coding记录
desc: 懵逼的报错，懵逼的解决，懵逼的浪费了一下午的时间。
---

懵逼的报错，懵逼的解决，懵逼的浪费了一下午的时间。

## 起因

从gitee上拉下来的代码

[draw-and-guess: 你画我猜 - 公开课， vuex，socket-io (gitee.com)](https://gitee.com/jepsonpp/draw-and-guess)

```bash
yarn && yarn serve
```

![701838C83F84BFFBF070C99B13546853](解决macOS不支持node-sass的报错/701838C83F84BFFBF070C99B13546853.png)

就报错了。

## 解决

从stackoverflow上找到了解决方法，看底下跟帖一堆ohhhhh，试了试果然可以。

懵逼的解决了。

![B60BB6FBAA8AB6CF9FFF0785A1010427](解决macOS不支持node-sass的报错/B60BB6FBAA8AB6CF9FFF0785A1010427.png)

```
yarn remove node-sass
yarn add sass
```

另外我的 sass-loader 版本是 8.0.2

以下是吐槽内容：

> 从百度查到的说版本问题换老版本4.14.1，然而我翻了yarn.lock node-sass 版本安装的就是4.14.1
>
> 找着另外的答案，说换最新版，然而最新版只支持webpack5，vue2 又是使用的webpack4
>
> 无奈之下打开谷歌搜了一下，搜到个外网的Stack Overflow，莫名其妙的就解决了。
