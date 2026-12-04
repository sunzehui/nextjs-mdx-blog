---
title: "No releases available for package,pecl 安装扩展提示No releases available for package"
date: 2021-12-28 00:00:00
desc: 安装php的扩展：redis 时报错了，说pecl的仓库没找到redis
---

安装php的扩展：redis 时报错了，说pecl的仓库没找到redis

执行下面命令之后再安装

```bash
$ sudo pecl search redis
```

```
$ pecl install redis

Build process completed successfully
Installing '/usr/local/Cellar/php@7.2/7.2.34_4/pecl/20170718/redis.so'
install ok: channel://pecl.php.net/redis-5.3.5
Extension redis enabled in php.ini
```
