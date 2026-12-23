// Serve only the packaged campus and its shared guestbook. Node 22.13+.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(process.env.BOARD_DB||path.join(__dirname,'alumni.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, entry TEXT NOT NULL)')
const read=db.prepare('SELECT entry FROM messages ORDER BY id DESC LIMIT 21 OFFSET ?')
if(!db.prepare('PRAGMA table_info(messages)').all().some(c=>c.name==='owner'))db.exec('ALTER TABLE messages ADD COLUMN owner TEXT')
db.exec('CREATE INDEX IF NOT EXISTS messages_owner ON messages(owner)')
const write=db.prepare('INSERT INTO messages(entry,owner) SELECT ?,? WHERE (SELECT count(*) FROM messages WHERE owner=?)<3')
http.createServer(async(req,res)=>{
 const reply=(status,data)=>{
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
 }
 try{
  const url=new URL(req.url,'http://localhost')
  if(url.pathname==='/'&&req.method==='GET'){
   res.setHeader('Content-Type','text/html; charset=utf-8')
   fs.createReadStream(path.join(__dirname,'../build/outdoor/漫游临川一中.html')).on('error',()=>reply(500,null)).pipe(res)
   return
  }
  if(url.pathname!=='/api/messages')return reply(404,null)
  if(req.method==='GET'){
   const n=Number(url.searchParams.get('offset'))
   if(!Number.isSafeInteger(n)||n<0)return reply(400,null)
   return reply(200,read.all(n).map(row=>JSON.parse(row.entry)))
  }
  if(req.method!=='POST')return reply(405,null)
  if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return reply(403,null)
  const chunks=[]
  let size=0
  for await(const chunk of req){
   size+=chunk.length
   if(size>8192)return reply(413,null)
   chunks.push(chunk)
  }
  const {p_token:token,p_action:action,p_data:body}=JSON.parse(Buffer.concat(chunks).toString())
  if(!/^[a-f0-9]{64}$/.test(token)||typeof token!=='string'||!body)return reply(400,null)
  const owner=require('node:crypto').createHash('sha256').update(token).digest('hex')
  if(action==='list'||action==='mine'){
   if(!Number.isSafeInteger(body.offset)||body.offset<0)return reply(400,null)
   const rows=db.prepare('SELECT id,entry,owner=? AS mine FROM messages WHERE ? OR owner=? ORDER BY id DESC LIMIT 21 OFFSET ?')
    .all(owner,Number(action==='list'),owner,body.offset)
   return reply(200,rows.map(r=>({...JSON.parse(r.entry),id:r.id,mine:!!r.mine})))
  }
  if(action==='delete'){
   if(!Number.isSafeInteger(body.id))return reply(400,null)
   const {changes}=db.prepare('DELETE FROM messages WHERE id=? AND owner=?').run(body.id,owner)
   return reply(changes?200:404,!!changes)
  }
  if(action!=='write')return reply(400,null)
  if(!Number.isInteger(body?.year)||body.year<10||body.year>27)return reply(400,null)
  const entry={year:body.year,date:new Date().toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})}
  for(const key of ['group','teacher','author','message']){
   if(key==='author'&&body.author===undefined)continue
   const value=body[key]
   if(typeof value!=='string'||!value.trim()||value.length>(key==='message'?500:24))return reply(400,null)
   entry[key]=value.trim()
  }
  if(!write.run(JSON.stringify(entry),owner,owner).changes)return reply(409,null)
  reply(201,entry)
 }catch(e){reply(e instanceof SyntaxError?400:500,null)}
}).listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1')
