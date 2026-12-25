package expo.modules.receiptocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ReceiptOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ReceiptOcr")

    // Trả về từng dòng chữ; y tính từ trên xuống, cùng đơn vị với height.
    AsyncFunction("readLines") { uri: Uri, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(InputImage.fromFilePath(context, uri))
        .addOnSuccessListener { result ->
          promise.resolve(
            result.textBlocks.flatMap { it.lines }.mapNotNull { line ->
              line.boundingBox?.let { box ->
                mapOf(
                  "text" to line.text,
                  "x" to box.left.toDouble(),
                  "y" to box.exactCenterY().toDouble(),
                  "height" to box.height().toDouble()
                )
              }
            }
          )
        }
        .addOnFailureListener { promise.reject("ERR_RECEIPT_OCR", it.message, it) }
        .addOnCompleteListener { recognizer.close() }
    }
  }
}
