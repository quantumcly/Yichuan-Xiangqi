// Recreate the original 弈川 application icon from scalable paths and maple grain.
// From this directory, run  xcrun swift MakeIcon.swift
// Optional first argument: path to the local macOS Kaiti.ttc font collection.
import Foundation
import CoreGraphics
import CoreText
import ImageIO

let fs = FileManager.default
let location = URL(fileURLWithPath: #filePath).standardizedFileURL.deletingLastPathComponent()
let space = CGColorSpace(name: CGColorSpace.sRGB)!
typealias Stops = [(CGFloat,Int)]
func pt(_ x:CGFloat,_ y:CGFloat) -> CGPoint { CGPoint(x:x, y:y) }
func ink(_ n:Int,_ a:CGFloat = 1) -> CGColor {
    let ch = [16,8,0].map { CGFloat((n >> $0) & 255)/255 }
    return CGColor(colorSpace:space,components:ch+[a])!
}
func gradient(_ stops:Stops) -> CGGradient {
    CGGradient(colorsSpace:space,colors:stops.map{ink($0.1)} as CFArray,locations:stops.map{$0.0})!
}
func canvas(_ size:Int) -> CGContext {
    let c = CGContext(data:nil,width:size,height:size,bitsPerComponent:8,bytesPerRow:0,
                      space:space,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    c.translateBy(x:0,y:CGFloat(size))
    let k=CGFloat(size)/1024
    c.scaleBy(x:k,y:-k)
    return c
}
func calligraphy() -> CGPath {
    var fonts = [CTFontCreateWithName("STKaitiSC-Black" as CFString,500,nil)]
    var urls = CommandLine.arguments.dropFirst().map{ URL(fileURLWithPath:$0) }
    let assets = URL(fileURLWithPath:"/System/Library/AssetsV2")
    for dir in (try? fs.contentsOfDirectory(at:assets,includingPropertiesForKeys:nil)) ?? []
            where dir.lastPathComponent.contains("MobileAsset_Font") {
        for folder in (try? fs.contentsOfDirectory(at:dir,includingPropertiesForKeys:nil)) ?? [] {
            let file = folder.appendingPathComponent("AssetData/Kaiti.ttc")
            if fs.fileExists(atPath:file.path) { urls.append(file) }
        }
    }
    for u in urls {
        let ds = CTFontManagerCreateFontDescriptorsFromURL(u as CFURL) as? [CTFontDescriptor] ?? []
        fonts += ds.map { CTFontCreateWithFontDescriptor($0,500,nil) }
    }
    for name in ["STKaitiSC-Black","STKaitiTC-Black","STKaitiSC-Bold","STKaitiTC-Bold"] {
        for f in fonts where CTFontCopyPostScriptName(f) as String == name {
            var u = "帥".utf16.first!, g = CGGlyph()
            if CTFontGetGlyphsForCharacters(f,&u,&g,1), let shape = CTFontCreatePathForGlyph(f,g,nil) {
                print("Calligraphy:",name)
                return shape
            }
        }
    }
    fatalError("Supply the path to macOS Kaiti.ttc as the first argument")
}
let seal = calligraphy()

// Continuous-curvature silhouette, 824-pixel art area on a 1024-pixel canvas.
func tile(_ inset:CGFloat = 0) -> CGPath {
    let p = CGMutablePath()
    p.move(to:pt(371,100))
    for step in 0..<4 {
        let t = CGAffineTransform(translationX:512,y:512).rotated(by:CGFloat(step)*CGFloat.pi/2).translatedBy(x:-512,y:-512)
        func P(_ x:CGFloat,_ y:CGFloat) -> CGPoint { pt(x,y).applying(t) }
        p.addLine(to:P(653,100))
        p.addCurve(to:P(831,123),control1:P(753,100),control2:P(795,104))
        p.addCurve(to:P(901,193),control1:P(861,139),control2:P(885,163))
        p.addCurve(to:P(924,371),control1:P(920,229),control2:P(924,271))
    }
    p.closeSubpath()
    let k = 1-inset/412
    var t = CGAffineTransform(translationX:512,y:512).scaledBy(x:k,y:k).translatedBy(x:-512,y:-512)
    return p.copy(using:&t)!
}
func art(small:Bool) -> CGImage {
    let c=canvas(small ? 512 : 2048)
    let cx:CGFloat = 512, cy:CGFloat = 490
    let radius:CGFloat = small ? 345 : 334
    let face = pt(cx,cy)
    func disc(_ r:CGFloat,_ dy:CGFloat=0,_ dx:CGFloat=0) -> CGPath {
        CGPath(ellipseIn:CGRect(x:cx-r+dx,y:cy-r+dy,width:2*r,height:2*r),transform:nil)
    }
    func fill(_ shape:CGPath,_ n:Int,_ a:CGFloat=1) {
        c.setFillColor(ink(n,a)); c.addPath(shape); c.fillPath()
    }
    func stroke(_ shape:CGPath,_ width:CGFloat,_ n:Int,_ a:CGFloat=1) {
        c.setStrokeColor(ink(n,a)); c.setLineWidth(width); c.addPath(shape); c.strokePath()
    }
    func clip(_ path:CGPath, _ body:()->Void) {
        c.saveGState(); c.addPath(path); c.clip(); body(); c.restoreGState()
    }
    func linear(_ path:CGPath,_ a:CGPoint,_ b:CGPoint,_ stops:Stops) {
        clip(path) {
            c.drawLinearGradient(gradient(stops),start:a,end:b,options:[.drawsBeforeStartLocation,.drawsAfterEndLocation])
        }
    }
    func radial(_ path:CGPath,_ a:CGPoint,_ b:CGPoint,_ r:CGFloat,_ stops:Stops) {
        clip(path) {
            c.drawRadialGradient(gradient(stops),startCenter:a,startRadius:0,endCenter:b,endRadius:r,
                                 options:[.drawsBeforeStartLocation,.drawsAfterEndLocation])
        }
    }
    func shade(_ path:CGPath,_ dx:CGFloat,_ dy:CGFloat,_ blur:CGFloat,_ n:Int,_ a:CGFloat) {
        let k = CGFloat(c.width)/1024
        c.saveGState()
        c.setShadow(offset:CGSize(width:dx*k,height:-dy*k),blur:blur*k,color:ink(n,a))
        fill(path,n)
        c.restoreGState()
    }
    var seed:UInt64 = 739146
    func rand() -> CGFloat {
        seed = seed &* 1664525 &+ 1013904223
        return CGFloat((seed >> 8) & 0xffffff)/16777216
    }
    let base = tile()
    shade(base,0,11,22,0x101916,0.27)
    linear(base,pt(480,100),pt(560,924),[(0,0x99c8b3),(0.17,0x3d7d70),(0.62,0x0e4a41),(1,0x072420)])
    radial(tile(4),pt(270,135),pt(445,386),690,[(0,0x559887),(0.4,0x276d60),(0.75,0x12483e),(1,0x0b312e)])
    if !small {
        clip(tile(5)) {
            // The diagonal lines and small L-shaped markers echo the board.
            let grid = CGMutablePath()
            for i:CGFloat in [-1,1] {
                grid.move(to:pt(0,512-512*i)); grid.addLine(to:pt(1024,512+512*i))
                for j:CGFloat in [-1,1] {
                    let x:CGFloat = 512+264*i, y:CGFloat = 512+264*j
                    grid.move(to:pt(x+8*i,y+45*j)); grid.addLine(to:pt(x+8*i,y+8*j))
                    grid.addLine(to:pt(x+45*i,y+8*j))
                }
                let a:CGFloat=512+i*264
                grid.move(to:pt(a,0)); grid.addLine(to:pt(a,1024))
                grid.move(to:pt(0,a)); grid.addLine(to:pt(1024,a))
            }
            stroke(grid,3,0xd8c28b,0.26)
            for _ in 0..<28000 {
                let x=rand()*830+97, y=rand()*830+97
                c.setFillColor(ink(rand()<0.5 ? 0xc4efd6 : 0x05281e,rand()*0.075))
                c.fill(CGRect(x:x,y:y,width:rand()*2.5+0.5,height:1.4))
            }
        }
        stroke(tile(7),2,0xdff5ce,0.17)
    }
    let top=pt(420,cy-radius), bottom=pt(590,cy+radius)
    let red:Stops=[(0,0x9c180d),(0.22,0xd2341e),(0.62,0xc12212),(1,0xa4190d)]
    // Deep amber side wall with a pair of lathe lines below the bevel.
    let side:Stops=[(0,0x6a3416),(0.04,0xa35a25),(0.12,0xdaa052),(0.28,0xf2b757),
                    (0.60,0xd2822e),(0.82,0xac521d),(0.94,0x763014),(1,0x491d0d)]
    let left=pt(cx-radius,cy), right=pt(cx+radius,cy)
    shade(disc(radius-4,43),18,27,42,0x031611,0.72)
    shade(disc(radius-4,45),0,7,13,0x041810,0.63)
    fill(disc(radius-1,46),0x52260e)
    for shift in [40,27,14,4] {
        let d=disc(radius,CGFloat(shift))
        linear(d,left,right,side)
        if shift == 27 {
            stroke(d,6,0x693117,0.7)
            stroke(disc(radius,30),2,0xffcd73,0.83)
        }
    }
    linear(disc(radius),top,bottom,[(0,0xfff9cf),(0.22,0xffe5a7),(0.57,0xf8ce7e),(0.84,0xe2a048),(1,0xb25e1d)])
    stroke(disc(radius),2.7,0x4a210c,0.47)
    stroke(disc(radius-6),4.5,0xfffada,0.64)
    linear(disc(radius-10),top,bottom,[(0,0xfff6c6),(0.3,0xffe6a7),(0.8,0xeeb463),(1,0xffdb8e)])
    if !small {
        fill(disc(radius-20,2),0xfff1af)
        linear(disc(radius-20),top,bottom,red)
        linear(disc(radius-30),top,bottom,[(0,0xfff4c2),(0.55,0xfde1a3),(1,0xf3ba66)])
        linear(disc(radius-46),top,bottom,[(0,0x974719),(0.5,0xeabc74),(1,0xfff2c4)])
    }
    let groove:CGFloat = small ? radius-23 : radius-52
    let core:CGFloat = groove-(small ? 26 : 16)
    fill(disc(groove,3),0xffefb5)
    linear(disc(groove),top,bottom,red)
    radial(disc(core),pt(414,369),face,core,[(0,0xfff7d6),(0.60,0xffe7b4),(0.87,0xffda92),(1,0xefba6a)])
    if !small {
        // Long, slightly irregular fibres crossing the turning.
        clip(disc(core)) {
            c.translateBy(x:cx,y:cy)
            c.rotate(by:-0.089)
            for _ in 0..<1800 {
                let y:CGFloat = rand()*580-290, x:CGFloat=rand()*780-440
                let span:CGFloat=rand()*360+8
                let path = CGMutablePath()
                func strand(_ n:CGFloat)->CGPoint {
                    let u=x+span*n
                    return pt(u,y+6*sin(u/98+y/105)+2.8*cos(u/57-y/69)+rand()*1.8)
                }
                path.move(to:strand(0))
                path.addCurve(to:strand(1),control1:strand(0.35),control2:strand(0.71))
                stroke(path,rand()*1.5+0.25,rand()<0.45 ? 0xa86525 : 0xffffff,rand()*0.071)
            }
        }
        stroke(disc(core-2),4,0xfff9d6,0.53)
    }
    // Center the actual ink bounds. A narrow honey highlight below the glyph
    // and a dark inset on its upper edge give it a cut lacquer finish.
    let bounds = seal.boundingBoxOfPath
    let size:CGFloat = small ? 456 : 404
    let f = size/bounds.height
    let t = CGAffineTransform(translationX:cx+1,y:cy+2).scaledBy(x:f,y:-f).translatedBy(x:-bounds.midX,y:-bounds.midY)
    var v = t
    let symbol = seal.copy(using:&v)!
    var low = CGAffineTransform(translationX:1,y:5)
    let light = symbol.copy(using:&low)!
    fill(light,0xfffbd6,0.93)
    stroke(light,5,0xfff5c1,0.81)
    stroke(symbol,small ? 12 : 3,0x99180a)
    linear(symbol,pt(454,cy-196),pt(558,cy+196),[(0,0xb92112),(0.25,0xd7301a),(0.76,0xc31e10),(1,0x9b150b)])
    if !small {
        clip(symbol) {
            let top = CGAffineTransform(translationX:1.5,y:4)
            let edge=CGMutablePath(); edge.addRect(CGRect(x:0,y:0,width:1024,height:1024))
            edge.addPath(symbol,transform:top)
            c.addPath(edge); c.setFillColor(ink(0x610e04,0.49)); c.fillPath(using:.evenOdd)
        }
    }
    return c.makeImage()!
}

func png(_ source:CGImage,_ size:Int) -> Data {
    let c=canvas(size)
    c.translateBy(x:0,y:1024); c.scaleBy(x:1,y:-1)
    c.interpolationQuality = .high
    c.draw(source,in:CGRect(x:0,y:0,width:1024,height:1024))
    let data=NSMutableData()
    let d=CGImageDestinationCreateWithData(data,"public.png" as CFString,1,nil)!
    CGImageDestinationAddImage(d,c.makeImage()!,nil)
    precondition(CGImageDestinationFinalize(d))
    return data as Data
}
func iconutil(_ args:[String]) throws {
    let p = Process()
    p.executableURL = URL(fileURLWithPath:"/usr/bin/iconutil")
    p.arguments = args
    try p.run(); p.waitUntilExit()
    guard p.terminationStatus == 0 else {
        throw NSError(domain:"iconutil",code:Int(p.terminationStatus),
                      userInfo:[NSLocalizedDescriptionKey:"iconutil could not convert the icon set."])
    }
}
let work=location.appendingPathComponent(".render-"+UUID().uuidString)
try fs.createDirectory(at:work,withIntermediateDirectories:false)
defer { try? fs.removeItem(at:work) }
let zoom=art(small:false), mini=art(small:true)
let originals = work.appendingPathComponent("original.iconset")
let decoded = work.appendingPathComponent("decoded.iconset")
let file = work.appendingPathComponent("AppIcon.icns")
try fs.createDirectory(at:originals,withIntermediateDirectories:false)
var assets=[String:Int]()
for side in [16,32,128,256,512] {
    for scale in [1,2] {
        let pixels=side*scale
        let name = "icon_\(side)x\(side)"+(scale == 2 ? "@2x" : "")+".png"
        let data=png(pixels<=64 ? mini : zoom,pixels)
        try data.write(to:originals.appendingPathComponent(name))
        assets[name]=pixels
    }
}
do {
    try iconutil(["-c","icns",originals.path,"-o",file.path])
    try iconutil(["-c","iconset",file.path,"-o",decoded.path])
} catch {
    fputs(error.localizedDescription+"\n",stderr)
    try? fs.removeItem(at:work)
    exit(1)
}
for (name,pixels) in assets {
    let url = decoded.appendingPathComponent(name)
    let source = CGImageSourceCreateWithURL(url as CFURL,nil)!
    let image = CGImageSourceCreateImageAtIndex(source,0,nil)!
    precondition(image.width==pixels && image.height==pixels)
    let c=canvas(pixels)
    c.draw(image,in:CGRect(x:0,y:0,width:1024,height:1024))
    let bytes=c.data!.assumingMemoryBound(to:UInt8.self)
    for x in [0,pixels-1] {
        for y in [0,pixels-1] { precondition(bytes[y*c.bytesPerRow+x*4+3]==0) }
    }
    precondition(bytes[(pixels/2)*c.bytesPerRow+pixels*2+3] == 255)
}
try Data(contentsOf:file).write(to:location.appendingPathComponent("AppIcon.icns"),options:.atomic)
try png(zoom,512).write(to:location.appendingPathComponent("AppIcon.png"),options:.atomic)
print("Verified \(assets.count) decoded icon representations, including corner and center alpha.")
