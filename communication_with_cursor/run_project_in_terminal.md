# run_project_in_terminal

**用户：**终端输入什么让项目运行？

**助手：**

在项目根目录运行：

```bash
npm run dev
```

如果要让手机同一局域网访问，用：

```bash
npm run dev:lan
```

然后浏览器打开：

- 本机：`http://localhost:3000`
- 手机：`http://你的电脑局域网IP:3000`（例如 `http://192.168.1.10:3000`）

如果还没装依赖，先执行：

```bash
npm install
```
