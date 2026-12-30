import AVFoundation
import CoreVideo
import Foundation

// Usage: swift encode_mp4.swift <out.mp4> <width> <height> <fps> <bitrate_bps>
// Reads raw tightly-packed RGBA8 frames (width * height * 4 bytes each) from stdin.

guard CommandLine.arguments.count == 6,
      let width = Int(CommandLine.arguments[2]),
      let height = Int(CommandLine.arguments[3]),
      let fps = Int32(CommandLine.arguments[4]),
      let bitrate = Int(CommandLine.arguments[5]) else {
    fputs("Usage: encode_mp4.swift <out.mp4> <width> <height> <fps> <bitrate_bps>\n", stderr)
    exit(1)
}

let outPath = CommandLine.arguments[1]
let outURL = URL(fileURLWithPath: outPath)
try? FileManager.default.removeItem(at: outURL)

let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true // faststart moov atom for instant browser playback

let videoSettings: [String: Any] = [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitrate,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: Int(fps) * 10,
        AVVideoAllowFrameReorderingKey: false,
    ],
]

let input = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
input.expectsMediaDataInRealTime = false

let pixelAttrs: [String: Any] = [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
]
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: pixelAttrs)
writer.add(input)

guard writer.startWriting() else {
    fputs("Failed to start writer: \(String(describing: writer.error))\n", stderr)
    exit(1)
}
writer.startSession(atSourceTime: .zero)

let frameBytes = width * height * 4
let stdinHandle = FileHandle.standardInput
var frameIndex: Int64 = 0

func readExact(_ count: Int) -> Data? {
    var buf = Data()
    buf.reserveCapacity(count)
    while buf.count < count {
        let chunk = stdinHandle.readData(ofLength: count - buf.count)
        if chunk.isEmpty {
            return buf.isEmpty ? nil : nil
        }
        buf.append(chunk)
    }
    return buf
}

while let bgra = readExact(frameBytes) {
    while !input.isReadyForMoreMediaData {
        Thread.sleep(forTimeInterval: 0.002)
    }
    var pbOpt: CVPixelBuffer?
    let status = CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pbOpt)
    guard status == kCVReturnSuccess, let pb = pbOpt else {
        fputs("CVPixelBufferPoolCreatePixelBuffer failed: \(status)\n", stderr)
        exit(1)
    }
    CVPixelBufferLockBaseAddress(pb, [])
    if let dst = CVPixelBufferGetBaseAddress(pb) {
        let dstBPR = CVPixelBufferGetBytesPerRow(pb)
        let srcBPR = width * 4
        bgra.withUnsafeBytes { raw in
            guard let src = raw.baseAddress else { return }
            if dstBPR == srcBPR {
                memcpy(dst, src, frameBytes)
            } else {
                for row in 0..<height {
                    memcpy(dst.advanced(by: row * dstBPR), src.advanced(by: row * srcBPR), srcBPR)
                }
            }
        }
    }
    CVPixelBufferUnlockBaseAddress(pb, [])
    let pts = CMTime(value: frameIndex, timescale: fps)
    if !adaptor.append(pb, withPresentationTime: pts) {
        fputs("Failed appending frame \(frameIndex): \(String(describing: writer.error))\n", stderr)
        exit(1)
    }
    frameIndex += 1
}

input.markAsFinished()
let sema = DispatchSemaphore(value: 0)
writer.finishWriting {
    sema.signal()
}
sema.wait()

if writer.status != .completed {
    fputs("Writer failed: \(String(describing: writer.error))\n", stderr)
    exit(1)
}
print("ENCODED: \(frameIndex) frames -> \(outPath)")
