---
title: 配置node环境
date: 2021-06-17 00:00:00
tags:
  - nodejs
desc: 配置node环境的命令记不下来，记录到博客里好了。
---

配置node环境的命令记不下来，记录到博客里好了。

首先去官网安装node

[Node.js 中文网 (nodejs.cn)](http://nodejs.cn/)

找到node安装目录，在里面新建包管理工具的全局模块文件夹：

```bash
mkdir npm_global && mkdir yarn_global && mkdir yarn_cache
```

为了节省C盘空间，将yarn和npm的全局模块位置改一下

#### npm

1. 查看 npm 当前配置  
    命令行输入`npm config ls`
2. 修改module和cache目录

   ```bash
   npm  config set prefix "D:\dev\nodejs\node_modules\npm\node_global_modules"
   npm  config set cache "D:\dev\nodejs\node_modules\npm\node_cache"
   ```

### yarn

1. 查看yarn位置

   ```bash
   yarn global bin
   yarn global dir
   ```
2. 修改module和cache目录

   ```bash
   yarn config  set global-folder "你的磁盘路径"
   yarn config set cache-folder "D:\Software\yarn\cache"
   ```

去配置环境变量，将node安装目录和npm、yarn全局模块目录都加到环境变量里

![环境变量.png](配置node环境/环境变量.png)

OK！

参考文章：

[(23条消息) 修改Yarn的全局安装和缓存位置，节省C盘空间提升速度_禅思院-CSDN博客_yarn 缓存目录](https://blog.csdn.net/alnorthword/article/details/97377677)

[(23条消息) 修改npm全局模块的路径_叫我恶魔-CSDN博客](https://blog.csdn.net/weixin_37746009/article/details/93179230)
