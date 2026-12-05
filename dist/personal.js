// 编辑正文即可更新站内栏目。填写 url 后，两个入口都会打开对应的个人网站页面。
export const sections = [
  { id: 'about', island: '珊瑚港', title: '关于我', text: '个人介绍待发布。', url: '' },
  { id: 'work', island: '星盘屿', title: '作品集', text: '潮汐群岛是一座可以扬帆探索的互动网站。以下是已入驻群岛的在线作品，也可直接航行至对应岛屿靠岸跳转。', url: '' },
  { id: 'contact', island: '灯塔岬', title: '联系我', text: '联系方式待发布。', url: '' }
];

// 绑定到岛屿的作品外链：靠岸对应岛屿会直接跳转到 url，同时自动整合展示在「作品集」栏目中。
export const portfolioProjects = [
  {
    id: 'local-preview',
    island: '鲸骨滩',
    title: '本地预览作品',
    summary: '本地开发预览站点（后续部署上线后可在此直接替换为线上地址）。',
    url: 'http://127.0.0.1:4173/'
  },
  {
    id: 'annotation-platform',
    island: '沉船湾',
    title: '图生视频评测标注平台',
    summary: '图生视频美学评测标注与模型评测平台。',
    url: 'http://8.148.29.132:3000'
  }
];

export const sectionForIsland = name => sections.find(section => section.island === name);
export const projectForIsland = name => portfolioProjects.find(project => project.island === name);
