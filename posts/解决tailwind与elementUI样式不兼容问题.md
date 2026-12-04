---
title: 解决tailwind与elementUI样式不兼容问题
date: 2022-03-02 00:00:00
tags:
  - css
desc: 项目中引入了elementUI和tailwindcss会出现按钮样式混杂的问题，一直关注tailwindcss仓库，终于在今天找到了答案。
---

项目中引入了elementUI和tailwindcss会出现按钮样式混杂的问题，一直关注tailwindcss仓库，终于在今天找到了答案。

## 重现 bug

在 vue3 中引入 `elementUI`,并配置 `tailwindcss`之后，创建一个 Element 按钮组件，发现样式不正常：

```html
<template>
    <div>
        Home page
        <ElButton type="primary">我是一个按钮</ElButton>
    </div>
</template>
```

![image-20220302182439114](解决tailwind与elementUI样式不兼容问题/image-20220302182439114.png)

调出 开发人员工具 之后，原来是 tailwindcss 的样式比 elementui 本身的样式优先级要高，它们都是使用的选择器是 `attribute selector`（属性选择器），所以是引用顺序的问题，找到思路以后动手吧。

但是事情远远没有我想象的这么简单，因为我使用的是按需引用，用的插件自动导入所需要的组件及其样式，所以其先后顺序我是控制不了的。

[Element Plus 按需引入 | 官方文档](https://element-plus.gitee.io/zh-CN/guide/quickstart.html#%E6%8C%89%E9%9C%80%E5%AF%BC%E5%85%A5)

bug 还原示例仓库：[rainym00d/bug_to_reproduce: vue bug to reproduce (github.com)](https://github.com/rainym00d/bug_to_reproduce)

## 解决方案

### 方案1 删除 @tailwindcss base 样式

这种做法简单粗暴，`base`里存放的是原生标签初始样式，删了那肯定不起冲突了，但会导致一些不可预料的问题

```scss
// @tailwind base;
@tailwind components;
@tailwind utilities;
```

### 方案2 全量引入 element ui

有个不是很完美但能够实现的方法，就是先把 `tailwindcss` 引入，之后再将`Element Plus`所有样式统一引入了，这种做法很明显，自带的 `treeShaking` 一大利好就无了。

```javascript
import { createApp } from 'vue'
import './css/app.css' // <- 引入 tailwindcss
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css' // -> 引入 element-plus
```

### 方案3 关闭默认样式 手动处理冲突样式

这个方法是比较推荐的，在 tailwindcss 的配置文件中关闭默认样式，然后手动导入样式，对有冲突的样式处理。

```javascript
// tailwind.config.js
module.exports = {
  corePlugins: {
    preflight: false,
  }
}
```

然后创建 `preflight.css`文件，去下面的 unpkg 复制基础样式到 `preflight.css`中，然后删掉 188 行关于 button 冲突的样式。

[https://unpkg.com/browse/tailwindcss@3.0.23/src/css/preflight.css](https://unpkg.com/browse/tailwindcss@3.0.23/src/css/preflight.css)

引入之后，删掉

![image-20220302184849477](解决tailwind与elementUI样式不兼容问题/image-20220302184849477.png)

然后完美解决

![image-20220302184923273](解决tailwind与elementUI样式不兼容问题/image-20220302184923273.png)

## 总结

出现问题自己思考解决不了马上翻一下仓库 issue 已经成为我的习惯了，很佩服那些为问题的解决推波助澜的大佬们，并且提问者也很专业，总之学到很多。

原 issue ：[[Bug Report] tailwind css has conflict with el-button · Issue #5693 · element-plus/element-plus (github.com)](https://github.com/element-plus/element-plus/issues/5693)
