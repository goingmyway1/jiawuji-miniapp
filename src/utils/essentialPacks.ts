export interface EssentialChecklistItem {
  key: string
  name: string
  unit: string
  defaultQty: number
  iconKey: string
  tip: string
  keywords: string[]
}

export interface EssentialPack {
  key: 'medicine' | 'emergency' | 'cleaning' | 'baby_pet'
  title: string
  subtitle: string
  iconKey: string
  items: EssentialChecklistItem[]
}

export const ESSENTIAL_PACKS: EssentialPack[] = [
  {
    key: 'medicine',
    title: '家庭小药箱',
    subtitle: '日常小伤小病与夜间突发不慌张',
    iconKey: 'medicine',
    items: [
      {
        key: 'med_thermometer',
        name: '电子体温计',
        unit: '支',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '发烧自测必备',
        keywords: ['体温计', '耳温枪', '额温枪']
      },
      {
        key: 'med_iodophor',
        name: '碘伏消毒棉签',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '独立包装擦伤即用',
        keywords: ['碘伏', '消毒棉签', '酒精棉']
      },
      {
        key: 'med_bandaid',
        name: '防水创可贴',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '厨房切伤或磨脚应急',
        keywords: ['创可贴', '创口贴', '邦迪']
      },
      {
        key: 'med_fever',
        name: '退烧止痛药',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '布洛芬或对乙酰氨基酚，注意定期查效期',
        keywords: ['退烧', '布洛芬', '对乙酰氨基酚', '芬必得', '泰诺']
      },
      {
        key: 'med_stomach',
        name: '蒙脱石散',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '急性腹泻应急常备',
        keywords: ['蒙脱石散', '止泻', '口服补液盐']
      },
      {
        key: 'med_saline',
        name: '生理盐水',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '冲洗伤口、洗鼻或眼部清洁',
        keywords: ['生理盐水', '氯化钠']
      },
      {
        key: 'med_gauze',
        name: '无菌医用纱布块',
        unit: '包',
        defaultQty: 2,
        iconKey: 'medicine',
        tip: '配合医用胶带包扎较大擦伤',
        keywords: ['医用纱布', '无菌纱布', '绷带']
      },
      {
        key: 'med_allergy',
        name: '抗过敏药',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '氯雷他定或西替利嗪，应对突发荨麻疹过敏',
        keywords: ['抗过敏', '氯雷他定', '西替利嗪', '开瑞坦']
      },
      {
        key: 'med_burn',
        name: '烫伤膏',
        unit: '支',
        defaultQty: 1,
        iconKey: 'medicine',
        tip: '下厨热油蒸汽轻度烫伤冷敷后涂抹',
        keywords: ['烫伤膏', '京万红', '美宝']
      }
    ]
  },
  {
    key: 'emergency',
    title: '居家应急包',
    subtitle: '停电、停水或突发险情的基础保障',
    iconKey: 'tools',
    items: [
      {
        key: 'em_flashlight',
        name: '强光手电筒',
        unit: '个',
        defaultQty: 1,
        iconKey: 'tools',
        tip: '停电照明，建议放玄关或床头固定层',
        keywords: ['手电筒', '应急灯', '露营灯']
      },
      {
        key: 'em_battery',
        name: '5号/7号备用电池',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'electronics',
        tip: '门锁、遥控器与手电筒备用电源',
        keywords: ['电池', '5号电池', '7号电池', '南孚']
      },
      {
        key: 'em_powerbank',
        name: '满电充电宝',
        unit: '个',
        defaultQty: 1,
        iconKey: 'electronics',
        tip: '断电时维持手机通讯',
        keywords: ['充电宝', '移动电源']
      },
      {
        key: 'em_water',
        name: '瓶装饮用水',
        unit: '箱',
        defaultQty: 1,
        iconKey: 'food',
        tip: '突发停水时保障饮用',
        keywords: ['矿泉水', '饮用水', '纯净水']
      },
      {
        key: 'em_biscuit',
        name: '耐储压缩饼干/罐头',
        unit: '盒',
        defaultQty: 2,
        iconKey: 'food',
        tip: '长保质期应急能量补给',
        keywords: ['压缩饼干', '罐头', '能量棒']
      },
      {
        key: 'em_fireblanket',
        name: '家用灭火毯',
        unit: '条',
        defaultQty: 1,
        iconKey: 'kitchen',
        tip: '建议挂在厨房远离灶台但伸手可及处',
        keywords: ['灭火毯', '灭火器']
      },
      {
        key: 'em_whistle',
        name: '高频求生哨',
        unit: '个',
        defaultQty: 1,
        iconKey: 'tools',
        tip: '省力发出高频求救信号',
        keywords: ['求生哨', '口哨', '应急哨']
      },
      {
        key: 'em_blanket',
        name: '保温急救毯',
        unit: '条',
        defaultQty: 2,
        iconKey: 'tools',
        tip: '折叠仅手掌大，防失温防雨',
        keywords: ['急救毯', '保温毯']
      }
    ]
  },
  {
    key: 'cleaning',
    title: '搬家与清洁常备',
    subtitle: '厨房去油、卫浴防霉与日常高频消耗',
    iconKey: 'cleaning',
    items: [
      {
        key: 'cl_tissue',
        name: '家用抽纸',
        unit: '提',
        defaultQty: 1,
        iconKey: 'daily',
        tip: '家庭消耗第一大户，建议设最低库存安全线',
        keywords: ['抽纸', '面巾纸']
      },
      {
        key: 'cl_trashbag',
        name: '抽绳垃圾袋',
        unit: '卷',
        defaultQty: 3,
        iconKey: 'daily',
        tip: '厨房与卫生间刚需耗材',
        keywords: ['垃圾袋']
      },
      {
        key: 'cl_kitchenwipe',
        name: '厨房去油湿巾',
        unit: '包',
        defaultQty: 2,
        iconKey: 'cleaning',
        tip: '做完饭随手一擦灶台油烟机',
        keywords: ['厨房湿巾', '去油湿巾']
      },
      {
        key: 'cl_dishsoap',
        name: '洗洁精',
        unit: '瓶',
        defaultQty: 1,
        iconKey: 'cleaning',
        tip: '餐具果蔬清洁',
        keywords: ['洗洁精', '洗碗液', '洗碗块']
      },
      {
        key: 'cl_laundry',
        name: '洗衣液/洗衣凝珠',
        unit: '瓶',
        defaultQty: 1,
        iconKey: 'cleaning',
        tip: '衣物日常洗护',
        keywords: ['洗衣液', '洗衣凝珠', '洗衣粉']
      },
      {
        key: 'cl_mold',
        name: '除霉啫喱',
        unit: '支',
        defaultQty: 1,
        iconKey: 'cleaning',
        tip: '水槽玻璃胶与洗衣机胶圈去黑霉',
        keywords: ['除霉', '除霉啫喱']
      },
      {
        key: 'cl_drain',
        name: '管道疏通剂',
        unit: '瓶',
        defaultQty: 1,
        iconKey: 'cleaning',
        tip: '预防浴室地漏毛发与厨房油垢堵塞',
        keywords: ['管道疏通', '疏通剂']
      },
      {
        key: 'cl_lint',
        name: '滚筒粘毛器',
        unit: '个',
        defaultQty: 1,
        iconKey: 'daily',
        tip: '沙发床单与深色衣物粘尘粘毛',
        keywords: ['粘毛器', '滚毛器', '粘尘纸']
      }
    ]
  },
  {
    key: 'baby_pet',
    title: '母婴与萌宠常备',
    subtitle: '有娃或养宠家庭的高频刚需备品',
    iconKey: 'baby',
    items: [
      {
        key: 'bp_cottontissue',
        name: '纯棉棉柔巾',
        unit: '包',
        defaultQty: 3,
        iconKey: 'baby',
        tip: '干湿两用洗脸擦手不掉絮',
        keywords: ['棉柔巾', '洗脸巾']
      },
      {
        key: 'bp_wetwipe',
        name: '纯水湿巾',
        unit: '包',
        defaultQty: 3,
        iconKey: 'baby',
        tip: '外出与居家清洁擦拭',
        keywords: ['湿巾', '婴儿湿巾', '宠物湿巾']
      },
      {
        key: 'bp_pad',
        name: '一次性护理垫/隔尿垫',
        unit: '包',
        defaultQty: 1,
        iconKey: 'baby',
        tip: '宝宝隔尿或宠物尿垫通用',
        keywords: ['隔尿垫', '尿垫', '护理垫']
      },
      {
        key: 'bp_sanitizer',
        name: '免洗洗手液',
        unit: '瓶',
        defaultQty: 1,
        iconKey: 'hygiene',
        tip: '外出回家或接触宠物后快速抑菌',
        keywords: ['免洗洗手液', '洗手液', '抑菌凝胶']
      },
      {
        key: 'bp_nasal',
        name: '生理海盐水鼻喷',
        unit: '瓶',
        defaultQty: 1,
        iconKey: 'baby',
        tip: '换季鼻塞干燥温和护理',
        keywords: ['海盐水', '鼻喷', '洗鼻']
      },
      {
        key: 'bp_deworm',
        name: '宠物内外驱虫药',
        unit: '盒',
        defaultQty: 1,
        iconKey: 'pet',
        tip: '建议开启每月定期换新/驱虫提醒',
        keywords: ['驱虫', '大宠爱', '福来恩', '超可信']
      }
    ]
  }
]
