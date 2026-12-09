package dev.ertugrul.belgekarart.pdftools

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class PdfToolsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var pendingPickPromise: Promise? = null
  private val ioExecutor = Executors.newSingleThreadExecutor()

  override fun definition() = ModuleDefinition {
    Name("PdfTools")

    AsyncFunction("pickPdfAsync") { promise: Promise ->
      if (pendingPickPromise != null) {
        promise.reject(CodedException("PDF_PICK_BUSY", "PDF seçici zaten açık", null))
        return@AsyncFunction
      }
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "application/pdf"
        putExtra(Intent.EXTRA_LOCAL_ONLY, false)
      }
      pendingPickPromise = promise
      try {
        appContext.throwingActivity.startActivityForResult(intent, REQUEST_CODE_PICK_PDF)
      } catch (e: Exception) {
        pendingPickPromise = null
        promise.reject(CodedException("PDF_PICK_FAILED", "PDF seçici açılamadı", e))
      }
    }

    AsyncFunction("getPdfInfoAsync") { fileUri: String ->
      val file = resolveLocalFile(fileUri)
      try {
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { pfd ->
          PdfRenderer(pfd).use { renderer ->
            mapOf("pageCount" to renderer.pageCount)
          }
        }
      } catch (e: SecurityException) {
        throw CodedException("PDF_ENCRYPTED", "Şifreli PDF dosyaları desteklenmiyor", e)
      } catch (e: CodedException) {
        throw e
      } catch (e: Exception) {
        throw CodedException("PDF_INVALID", "PDF dosyası okunamadı", e)
      }
    }

    AsyncFunction("renderPdfPageAsync") { fileUri: String, pageIndex: Int, maxSide: Int ->
      if (maxSide !in 64..4096) {
        throw CodedException("PDF_INVALID", "Geçersiz boyut sınırı: $maxSide", null)
      }
      val file = resolveLocalFile(fileUri)
      try {
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { pfd ->
          PdfRenderer(pfd).use { renderer ->
            if (pageIndex < 0 || pageIndex >= renderer.pageCount) {
              throw CodedException("PDF_INVALID", "Geçersiz sayfa numarası: $pageIndex", null)
            }
            renderer.openPage(pageIndex).use { page ->
              val pageW = page.width.coerceAtLeast(1)
              val pageH = page.height.coerceAtLeast(1)
              val longest = maxOf(pageW, pageH).toDouble()
              val scale = maxSide.toDouble() / longest
              val outW = (pageW * scale).toInt().coerceIn(1, maxSide)
              val outH = (pageH * scale).toInt().coerceIn(1, maxSide)

              val bitmap = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888)
              try {
                Canvas(bitmap).drawColor(Color.WHITE)
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)

                val suffix = (Math.random() * 1_000_000).toInt()
                val outFile = File(
                  context.cacheDir,
                  "pdf-p${pageIndex}-${System.currentTimeMillis()}-${suffix}.jpg"
                )
                val quality = if (maxSide >= 1000) 95 else 82
                FileOutputStream(outFile).use { stream ->
                  if (!bitmap.compress(Bitmap.CompressFormat.JPEG, quality, stream)) {
                    throw CodedException("PDF_INVALID", "PDF sayfası JPEG olarak yazılamadı", null)
                  }
                }
                mapOf(
                  "uri" to "file://${outFile.absolutePath}",
                  "width" to outW,
                  "height" to outH
                )
              } finally {
                bitmap.recycle()
              }
            }
          }
        }
      } catch (e: SecurityException) {
        throw CodedException("PDF_ENCRYPTED", "Şifreli PDF dosyaları desteklenmiyor", e)
      } catch (e: CodedException) {
        throw e
      } catch (e: Exception) {
        throw CodedException("PDF_INVALID", "PDF sayfası işlenemedi", e)
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE_PICK_PDF) return@OnActivityResult
      val promise = pendingPickPromise ?: return@OnActivityResult
      pendingPickPromise = null

      val uri: Uri? = if (payload.resultCode == Activity.RESULT_OK) payload.data?.data else null
      if (uri == null) {
        promise.resolve(null)
        return@OnActivityResult
      }

      val appCtx = appContext.reactContext
      if (appCtx == null) {
        promise.reject(CodedException("PDF_READ_FAILED", "Uygulama bağlamı hazır değil", null))
        return@OnActivityResult
      }

      ioExecutor.execute {
        try {
          val input = appCtx.contentResolver.openInputStream(uri)
            ?: throw IllegalStateException("Dosya akışı açılamadı")
          val outFile = File(appCtx.cacheDir, "pdf-in-${System.currentTimeMillis()}.pdf")
          input.use { stream ->
            FileOutputStream(outFile).use { out ->
              stream.copyTo(out)
            }
          }
          promise.resolve("file://${outFile.absolutePath}")
        } catch (e: Exception) {
          promise.reject(CodedException("PDF_READ_FAILED", "PDF okunamadı", e))
        }
      }
    }

    OnDestroy {
      ioExecutor.shutdown()
    }
  }

  private fun resolveLocalFile(fileUri: String): File {
    val parsed = Uri.parse(fileUri)
    val path = if (parsed.scheme == "file" || parsed.scheme == null) parsed.path else null
    if (path.isNullOrBlank()) {
      throw CodedException("PDF_INVALID", "Geçersiz PDF dosya yolu", null)
    }
    val file = File(path)
    if (!file.exists() || !file.isFile) {
      throw CodedException("PDF_INVALID", "PDF dosyası bulunamadı", null)
    }
    return file
  }

  companion object {
    private const val REQUEST_CODE_PICK_PDF = 42817
  }
}
