import ExpoModulesCore
import Vision

public class ReceiptOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReceiptOcr")

    // Trả về từng dòng chữ; y tính từ trên xuống, cùng đơn vị với height.
    AsyncFunction("readLines") { (url: URL) -> [[String: Any]] in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false // Sửa chính tả dễ làm sai con số.
      let supported = (try? request.supportedRecognitionLanguages()) ?? []
      request.recognitionLanguages = ["vi-VT", "en-US"].filter(supported.contains)
      try VNImageRequestHandler(url: url).perform([request])
      return (request.results ?? []).compactMap { line in
        guard let text = line.topCandidates(1).first?.string else { return nil }
        let box = line.boundingBox // Vision đặt gốc ở góc dưới bên trái.
        return ["text": text, "x": box.minX, "y": 1 - box.midY, "height": box.height]
      }
    }
  }
}
