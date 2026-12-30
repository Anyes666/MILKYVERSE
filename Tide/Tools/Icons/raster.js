function canvas2d(width,height) {
    const c = document.createElement("canvas")
    c.width = width
    c.height = height
    const ctx = c.getContext("2d", {willReadFrequently:true})
    ctx.imageSmoothingQuality = "high"
    return ctx
}

async function decodeImage(src) {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
}

async function render([src,w,h,color]) {
    const svg = await decodeImage(src)
    const large = canvas2d(w*4,h*4)
    large.drawImage(svg,0,0,w*4,h*4)
    const out = canvas2d(w,h)
    out.drawImage(large.canvas,0,0,w,h)
    const png = out.canvas.toDataURL()
    const check = await decodeImage(png)
    out.clearRect(0,0,w,h)
    out.drawImage(check,0,0)
    const pixels = out.getImageData(0,0,w,h).data
    let opaque=0, margin=w, coverage=0
    for(let i=0;i<pixels.length;i+=4){
        const a=pixels[i+3]
        if(!a) continue
        if(!color && (pixels[i]!==255 || pixels[i+1]!==255 || pixels[i+2]!==255))
            throw Error("Tint mask has nonwhite visible pixels")
        const x=i/4%w, y=Math.floor(i/4/w)
        margin=Math.min(margin,x,y,w-x-1,h-y-1)
        coverage+=a/255
        if(a===255) opaque++
    }
    return {png,size:[check.width,check.height],margin,opaque,coverage:+(coverage/(w*h)).toFixed(4)}
}

async function proofSheet([kind,pngs,names]) {
    const ornaments = kind==="ornaments"
    const size = parseInt(kind)
    const single = size===72
    const width = ornaments ? 536 : single ? 1120 : 640
    const height = ornaments ? 480 : single ? 696 : 800
    const cols = single ? 10 : 5
    const row = single ? 116 : 66
    const sheet = canvas2d(width*(single?1:2),height)
    for(let i=0;i<(single?1:2);i++){
        sheet.save()
        sheet.translate(i*width,0)
        sheet.fillStyle = i ? "#f8f0db" : "#103249"
        sheet.fillRect(0,0,width,height)
        if(ornaments){
            sheet.drawImage(await decodeImage(pngs.crest),12,10)
            sheet.drawImage(await decodeImage(pngs.divider),12,400,512,64)
        } else {
            for(const [index,name] of names.entries()){
                const icon = canvas2d(size,size)
                icon.drawImage(await decodeImage(pngs[name]),0,0,size,size)
                if(i){
                    icon.globalCompositeOperation="source-in"
                    icon.fillStyle="#18556a"
                    icon.fillRect(0,0,size,size)
                }
                const x=(index%cols+.5)*width/cols
                const y=Math.floor(index/cols)*row+8
                sheet.drawImage(icon.canvas,x-size/2,y)
                sheet.font="12px Consolas,monospace"
                sheet.textAlign="center"
                sheet.fillStyle=i?"#40626f":"#88c5c5"
                sheet.fillText(name,x,y+size+16)
            }
        }
        sheet.restore()
    }
    return sheet.canvas.toDataURL()
}
