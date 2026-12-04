// 编辑正文即可更新站内栏目。填写 url 后，两个入口都会打开对应的个人网站页面。
export const sections = [
  { id: 'about', island: '珊瑚港', title: '关于我', text: '个人介绍待发布。', url: '' },
  { id: 'work', island: '星盘屿', title: '作品集', text: '潮汐群岛是一座可以扬帆探索的互动网站。沿着海图抵达八座岛屿，在锚地打开各自的航海日志。', url: '' },
  { id: 'contact', island: '灯塔岬', title: '联系我', text: '联系方式待发布。', url: '' }
];

export const sectionForIsland = name => sections.find(section => section.island === name);
