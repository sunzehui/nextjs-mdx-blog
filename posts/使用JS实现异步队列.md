---
title: 使用JS实现异步队列
date: 2021-10-02 00:00:00
tags:
  - JavaScript
desc: 需要顺序执行的任务太多了怎么办？写个异步队列吧！
---

需要顺序执行的任务太多了怎么办？写个异步队列吧！

## 代码实现

```typescript
// async-queue.ts
export default class AsyncQueue {
    private running: Boolean;
    private queue: Array<() => Promise<any>>;

    constructor() {
        this.running = false;
        this.queue = [];
    }

    public push(Fn: Function): void {
        setTimeout(() => {
            this.queue.push(async () => {
                this.running = true
                await Fn();
                this.running = false
                this.queue.shift()?.();
            });

            if (!this.running) {
                this.queue.shift()?.();
            }
        })
    }
}
```

测试：

```typescript

// index.ts
import AsyncQueue from "./async-queue";

const sleep = (t: number) => new Promise(resolve => setTimeout(resolve, t))

const queue = new AsyncQueue();

queue.push(async () => {
    await sleep(1000)
    console.log(new Date().toLocaleTimeString())
})

queue.push(async () => {
    await sleep(1000)
    console.log(new Date().toLocaleTimeString())
})

queue.push(async () => {
    await sleep(1000)
    console.log(new Date().toLocaleTimeString())
})

queue.push(async () => {
    await sleep(1000)
    console.log(new Date().toLocaleTimeString())
})

queue.push(async () => {
    await sleep(1000)
    console.log(new Date().toLocaleTimeString())
})
```

## 效果

```bash
下午5:02:42
下午5:02:43
下午5:02:44
下午5:02:45
下午5:02:46
```

## 来源

> [【JS】设计一个异步队列_哔哩哔哩_bilibili](https://www.bilibili.com/video/BV1Rf4y1j7sx)
