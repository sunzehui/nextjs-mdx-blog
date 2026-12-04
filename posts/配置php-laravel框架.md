---
title: 配置php-laravel框架
date: 2021-06-08 00:00:00
tags:
  - php
desc: 听说有小伙伴不会装laravel框架？这么好看的框架还不赶快搞起来！
---

听说有小伙伴不会装laravel框架？这么好看的框架还不赶快搞起来！

参考：[安装配置 | 快速入门 | Laravel 5.7 中文文档 (laravelacademy.org)](https://laravelacademy.org/post/9528.html)

## 配置laravel环境

composer类似npm，帮我们装库的工具，但官方不这么认为。。

1. 下载并且运行

   [Composer-Setup.exe](https://getcomposer.org/Composer-Setup.exe)

到了这一步**Setting Check**，让我们选php解释器，找到你的php.exe

![composer1](配置php-laravel框架/composer1.png)

剩下的一路点next

测试有没有安装成功：

```bashsh
> composer -V
Composer version 123123
```

不行就检查php有没有加入到环境变量

2. 全局安装laravel

   ```bash
   composer global require "laravel/installer"
   ```
3. 将laravel添加到环境变量

现在他没帮我们配置环境变量，要自己配置（文档没写，有点坑）

因为laravel在composer文件夹里，先找到composer在哪，再找到laravel，添加到环境变量就好了

参考知乎大佬（姜小豆）的回答：

可以用composer命令的话，用 **composer config -l -g**

找到home配置就能看到了 *[home] C:/Users/Administrator/AppData/Roaming/Composer*

进入这个路径，继续翻到composer/vendor/bin，就可以看见laravel了。将C:/Users/Administrator/AppData/Roaming/Composer/composer/vendor/bin 添加到环境变量里，测试laravel：

```bash
> laravel -V
Laravel Installer 4.0.0
```

到此，laravel安装结束。

## 新建laravel项目

```bash
composer create-project --prefer-dist laravel/laravel laravel-demo
```

```bash
cd laravel-demo
```

```BASH
php artisan serve
```

laravel的默认页面还是很漂亮的！

![laravel](配置php-laravel框架/laravel.png)
