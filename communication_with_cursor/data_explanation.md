# data_explanation

> 存档说明：本轮对话主题为「目标架构图中 Supabase 三个模块」与「PRD 第 5 节三张表」之间的关系。

## 问题（摘要）

架构图里 Supabase 侧有 **Auth**、**DB（Postgres + RLS）**、**Storage** 三个模块；PRD `Clozy-PRD-MVP-v2.md` 第 5 节定义 **`profiles`**、**`clothing_items`**（ClothingItems）、**`outfits`**（Outfits）三张表。它们之间是什么关系？

## 结论（摘要）

- 图中的 **三个模块**是 Supabase 的**三类产品能力**，不是「每张表各占一个模块」。
- PRD 里的 **三张业务表全部落在 Postgres**，即图中的 **DB** 这一块。
- **Auth**：提供 `auth.users`、匿名登录与会话；`profiles.id` 与 `auth.users.id` 对齐；`clothing_items.user_id`、`outfits.user_id` 也指向该用户体系。
- **Storage**：存衣物 PNG 等文件（如 bucket `clothing`）；**不是**与 `profiles` 并列的第四张「表」。`clothing_items.image_url` 指向存储中的对象（或其公开 URL）。

## 对照表

| 图中模块     | 与 PRD 表的关系 |
|--------------|-----------------|
| Auth         | 不单独对应某一张表；为所有表的 `user_id` / `profiles.id` 提供身份。 |
| DB           | 存放 `profiles`、`clothing_items`、`outfits` 及 RLS。 |
| Storage      | 存放图片文件；通过 `clothing_items.image_url` 与业务关联。 |

## 若需更贴 PRD 的架构表达

可在架构图的 **DB** 节点内注明：`profiles`, `clothing_items`, `outfits`，避免误解为「三个云模块 = 三张表」。

---

*生成自 Clozy 项目内与 Cursor 的对话整理。*
