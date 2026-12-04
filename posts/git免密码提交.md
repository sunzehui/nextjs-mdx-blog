---
title: git免密码提交
date: 2021-06-17 00:00:00
tags:
  - git
desc: 刚装上win11，突然不能提交git免密码了，教程差点找不着了，记录一下
---

刚装上win11，突然不能提交git免密码了，教程差点找不着了，记录一下

以前配置好了的，现在提交要密码了，估计是私钥储存在了C盘，装上win11就把C盘清了。

具体过程：

- 设置本地git用户配置

```bash
git config --global user.name "用户名"
```

```bash
git config --global user.email "邮箱"
```

- 创建SSH Key，私钥和公钥

```bash
ssh-keygen -t rsa -C "用户名"
```

- 用ssh-copy-id将公钥复制到远程机器中

```bash
ssh-copy-id -i .ssh/id_rsa.pub 用户名字@192.168.x.xxx
```
