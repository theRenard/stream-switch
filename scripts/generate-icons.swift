import AppKit
import Foundation
let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
func render(_ size: Int, toolbar: Bool = false) throws -> Data {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    let transform = NSAffineTransform(); transform.scale(by: CGFloat(size) / 128); transform.concat()
    if !toolbar {
        NSColor(srgbRed: 197/255, green: 242/255, blue: 123/255, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: 4, y: 4, width: 120, height: 120), xRadius: 28, yRadius: 28).fill()
    }
    (toolbar ? NSColor.black : NSColor(srgbRed: 23/255, green: 32/255, blue: 22/255, alpha: 1)).set()
    let line = NSBezierPath(); line.lineWidth = 8; line.lineCapStyle = .round; line.lineJoinStyle = .round
    line.move(to: NSPoint(x: 76,y: 94)); line.line(to: NSPoint(x: 35,y: 94))
    line.curve(to: NSPoint(x: 27,y: 86), controlPoint1: NSPoint(x: 30,y: 94), controlPoint2: NSPoint(x: 27,y: 91))
    line.line(to: NSPoint(x: 27,y: 42)); line.curve(to: NSPoint(x: 35,y: 34), controlPoint1: NSPoint(x: 27,y: 37), controlPoint2: NSPoint(x: 30,y: 34))
    line.line(to: NSPoint(x: 93,y: 34)); line.curve(to: NSPoint(x: 101,y: 42), controlPoint1: NSPoint(x: 98,y: 34), controlPoint2: NSPoint(x: 101,y: 37))
    line.line(to: NSPoint(x: 101,y: 62)); line.stroke()
    let arrow = NSBezierPath(); arrow.lineWidth = 8; arrow.lineCapStyle = .round; arrow.lineJoinStyle = .round
    arrow.move(to: NSPoint(x: 77,y: 101)); arrow.line(to: NSPoint(x: 104,y: 101)); arrow.line(to: NSPoint(x: 104,y: 74))
    arrow.move(to: NSPoint(x: 103,y: 100)); arrow.line(to: NSPoint(x: 76,y: 73)); arrow.stroke()
    let play = NSBezierPath(); play.move(to: NSPoint(x: 52,y: 76)); play.line(to: NSPoint(x: 75,y: 62)); play.line(to: NSPoint(x: 52,y: 48)); play.close(); play.fill()
    NSGraphicsContext.restoreGraphicsState()
    return bitmap.representation(using: .png, properties: [:])!
}
let icons = root.appendingPathComponent("extension/icons")
for size in [16, 32, 48, 64, 96, 128, 256, 512, 1024] { try render(size).write(to: icons.appendingPathComponent("icon-\(size).png")) }
for size in [16, 19, 32, 38, 48, 64] { try render(size, toolbar: true).write(to: icons.appendingPathComponent("toolbar-\(size).png")) }
let assets = root.appendingPathComponent("build/Stream Switch/Stream Switch/Assets.xcassets")
if FileManager.default.fileExists(atPath: assets.path) {
    let appIcon = assets.appendingPathComponent("AppIcon.appiconset")
    var images: [[String: String]] = []
    for size in [16, 32, 128, 256, 512] {
        for scale in [1, 2] {
            let filename = "icon-\(size)-\(scale)x.png"
            try render(size * scale).write(to: appIcon.appendingPathComponent(filename))
            images.append(["idiom":"mac", "size":"\(size)x\(size)", "scale":"\(scale)x", "filename": filename])
        }
    }
    let contents: [String: Any] = ["images": images, "info": ["author":"xcode", "version":1]]
    try JSONSerialization.data(withJSONObject: contents, options: [.prettyPrinted, .sortedKeys]).write(to: appIcon.appendingPathComponent("Contents.json"))
    let large = assets.appendingPathComponent("LargeIcon.imageset")
    try render(256).write(to: large.appendingPathComponent("Icon.png"))
    try JSONSerialization.data(withJSONObject: ["images": [["idiom":"universal", "filename":"Icon.png"]], "info": ["author":"xcode", "version":1]]).write(to: large.appendingPathComponent("Contents.json"))
    try render(256).write(to: root.appendingPathComponent("build/Stream Switch/Stream Switch/Resources/Icon.png"))
}
print("Generated extension, toolbar and macOS app icons.")
