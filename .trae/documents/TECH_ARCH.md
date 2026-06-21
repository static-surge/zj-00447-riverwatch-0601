## 1. 架构设计

本项目为纯前端本地计算工具，无需后端服务，所有数据处理和计算均在浏览器端完成。

```mermaid
graph TD
    A["用户界面层 (React Components)"] --> B["状态管理层 (React Hooks)"]
    B --> C["业务逻辑层 (评估引擎)"]
    C --> D["数据模型层 (TypeScript Types)"]
    E["静态资源层"] --> A
    F["场景样例数据"] --> C
```

### 1.1 分层说明
- **用户界面层**：负责数据输入、结果展示和用户交互
- **状态管理层**：使用 React Hooks 管理表单状态和评估结果
- **业务逻辑层**：核心评估算法、风险计算、建议生成
- **数据模型层**：TypeScript 类型定义，确保数据结构一致性
- **静态资源层**：字体、图标、样式文件
- **场景样例数据**：三种典型场景的预置数据

---

## 2. 技术选型

### 2.1 核心技术栈
- **前端框架**：React 18 + TypeScript
- **构建工具**：Vite 5
- **样式方案**：TailwindCSS 3
- **图标库**：Lucide React
- **图表可视化**：Recharts

### 2.2 技术选型理由
- **React 18**：成熟稳定，组件化开发，适合交互复杂的工具类应用
- **TypeScript**：强类型保障，减少运行时错误，适合复杂计算逻辑
- **Vite**：极速开发体验，热更新快，构建效率高
- **TailwindCSS**：原子化CSS，快速实现响应式布局和精美UI
- **Recharts**：React生态图表库，支持热力图、折线图等多种可视化

---

## 3. 目录结构

```
zj-00447-riverwatch/
├── src/
│   ├── components/          # 组件目录
│   │   ├── layout/         # 布局组件
│   │   ├── form/           # 表单输入组件
│   │   ├── report/         # 报告展示组件
│   │   └── common/         # 公共组件
│   ├── hooks/              # 自定义 Hooks
│   ├── types/              # TypeScript 类型定义
│   ├── utils/              # 工具函数
│   │   ├── assessment.ts   # 核心评估算法
│   │   └── validator.ts    # 数据校验
│   ├── data/               # 场景样例数据
│   ├── App.tsx             # 主应用组件
│   ├── main.tsx            # 入口文件
│   └── index.css           # 全局样式
├── public/                 # 静态资源
├── index.html              # HTML 模板
├── vite.config.ts          # Vite 配置
├── tailwind.config.js      # TailwindCSS 配置
└── tsconfig.json           # TypeScript 配置
```

---

## 4. 数据模型定义

### 4.1 核心数据类型

```typescript
// 分时水文气象数据
interface TimeSlotData {
  id: string;
  time: string;           // 时段，如 "08:00-09:00"
  waterLevel: number;     // 水位（米）
  flowRate: number;       // 流速（米/秒）
  rainfall: number;       // 降雨量（毫米/小时）
  windForce: number;      // 风力等级
  audienceDensity: number; // 观众密度（人/平方米）
}

// 航道与龙舟参数
interface ChannelParams {
  channelWidth: number;      // 航道宽度（米）
  channelDepth: number;      // 航道水深（米）
  boatLength: number;        // 龙舟长度（米）
  boatWidth: number;         // 龙舟宽度（米）
  boatDraft: number;         // 龙舟吃水深（米）
  isOldCedar: boolean;       // 是否为老杉木龙舟
}

// 人员与救援配置
interface PersonnelParams {
  totalParticipants: number; // 参赛总人数
  boatCount: number;         // 龙舟数量
  rescueBoats: number;       // 救援船数量
  channelLength: number;     // 航道长度（米）
  safetyOfficers: number;    // 现有安全员数量
}

// 观众分布参数
interface AudienceParams {
  childAreaCount: number;    // 儿童围观区数量
  childAreaLocations: string[]; // 儿童区位置
  dockingPoints: number;     // 靠岸点数量
  maxDensity: number;        // 最大观众密度
}

// 风险评估结果
interface RiskAssessment {
  timeSlot: string;
  overallScore: number;      // 综合风险评分 0-100
  riskLevel: 'safe' | 'caution' | 'warning' | 'danger';
  dimensions: {
    hydrology: number;       // 水文风险
    weather: number;         // 气象风险
    channel: number;         // 航道适配
    personnel: number;       // 人员安全
    audience: number;        // 观众安全
    rescue: number;          // 救援能力
  };
  specialFactors: string[];  // 触发的特殊因素
}

// 评估报告
interface AssessmentReport {
  timeSlotAssessments: RiskAssessment[];
  suggestedStartTime: string;
  additionalSafetyOfficers: number;
  restrictedAreas: string[];
  dataAnomalies: string[];
  recommendations: {
    priority: 'high' | 'medium' | 'low';
    content: string;
  }[];
}
```

---

## 5. 核心评估算法设计

### 5.1 权重分配
| 评估维度 | 权重 | 说明 |
|----------|------|------|
| 水文风险 | 25% | 水位、流速、变化趋势 |
| 气象风险 | 20% | 降雨、风力 |
| 航道适配 | 15% | 宽度、吃水深余量 |
| 人员安全 | 15% | 载重、人员配置 |
| 观众安全 | 15% | 密度、儿童区、靠岸点 |
| 救援能力 | 10% | 救援船覆盖 |

### 5.2 评分计算逻辑
1. 每个维度独立计算 0-100 分（分数越高风险越大）
2. 按权重加权求和得到综合评分
3. 根据综合评分确定风险等级
4. 特殊因素触发时额外叠加风险加成

### 5.3 特殊因素规则
- **老杉木龙舟**：吃水深增加 0.3m 安全余量校验，航道适配评分 +10
- **靠岸点拥挤**：密度 > 0.8人/㎡，观众安全评分 +15
- **突发降雨**：降雨 > 10mm/h，气象风险评分 +20
- **儿童区**：儿童占比 > 30%，观众安全评分 +10，建议增派安全员
- **救援船不足**：每缺少1艘覆盖船，救援能力评分 +15

---

## 6. 路由定义

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | 主评估页 | 数据输入、评估计算、报告展示一体化页面 |

本应用为单页应用，所有功能集中在主页面完成。

---

## 7. 开发规范

### 7.1 组件规范
- 函数式组件 + TypeScript + React Hooks
- 组件职责单一，每个组件不超过 200 行
- 使用默认导出，命名采用 PascalCase

### 7.2 样式规范
- 优先使用 TailwindCSS 原子类
- 复杂动画使用 CSS 变量和 @keyframes
- 颜色使用 CSS 变量定义，便于主题切换

### 7.3 代码质量
- ESLint + Prettier 保证代码风格一致
- 核心算法函数需添加 JSDoc 注释
- 表单数据需做类型校验和范围校验
