import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = process.env.UNI_OUTPUT_DIR || 'dist/build/mp-weixin'
for (const path of ['app.json','pages/family/index.wxml','pages/restock/index.wxml','pages/family-setup/index.wxml']) {
  assert.ok(existsSync(join(root,path)), '缺少构建文件 ' + path)
}
function verify(dir) {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name)
    if (entry.isDirectory()) verify(path)
    else if (/\.(js|json|wxml)$/.test(path)) {
      const match = readFileSync(path,'utf8').match(/invite\/index|families\/join|invite-code\/refresh|restock-poster-sheet|发微信群|邀请成员|分享给微信好友|输入邀请码加入|open-type="share"/i)
      if (match) throw Error('个人版包含分享入口 ' + path + ' ' + match[0])
    }
  }
}
verify(root)
console.log('个人版检查通过，未发现家庭邀请、加入或补货分享入口。')
