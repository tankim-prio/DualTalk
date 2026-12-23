package io.github.tankimprio.dualtalk.nativetools

import android.net.Uri
import com.google.android.gms.tasks.Task
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

/** On-device ML Kit translation, plus a file checksum fast enough for speech models. */
class DualTalkNativeModule : Module() {
  private val translators = ConcurrentHashMap<String, Translator>()

  override fun definition() = ModuleDefinition {
    Name("DualTalkNative")

    AsyncFunction("isLanguageReady") { language: String, promise: Promise ->
      settle(RemoteModelManager.getInstance().isModelDownloaded(modelFor(language)), promise) { it }
    }

    AsyncFunction("downloadLanguage") { language: String, promise: Promise ->
      val conditions = DownloadConditions.Builder().build()
      settle(RemoteModelManager.getInstance().download(modelFor(language), conditions), promise) { null }
    }

    AsyncFunction("translate") { text: String, source: String, target: String, promise: Promise ->
      settle(translatorFor(source, target).translate(text), promise) { it }
    }

    AsyncFunction("sha256") { uri: String ->
      val path = requireNotNull(Uri.parse(uri).path) { "Not a file address" }
      val digest = MessageDigest.getInstance("SHA-256")
      File(path).inputStream().use { input ->
        val buffer = ByteArray(1 shl 16)
        while (true) {
          val read = input.read(buffer)
          if (read < 0) break
          digest.update(buffer, 0, read)
        }
      }
      return@AsyncFunction digest.digest().joinToString("") { "%02x".format(it) }
    }

    OnDestroy {
      translators.values.forEach { it.close() }
      translators.clear()
    }
  }

  private fun languageTag(language: String): String =
    requireNotNull(TranslateLanguage.fromLanguageTag(language)) { "Unsupported language: $language" }

  private fun modelFor(language: String): TranslateRemoteModel =
    TranslateRemoteModel.Builder(languageTag(language)).build()

  private fun translatorFor(source: String, target: String): Translator =
    translators.getOrPut("$source>$target") {
      Translation.getClient(
        TranslatorOptions.Builder()
          .setSourceLanguage(languageTag(source))
          .setTargetLanguage(languageTag(target))
          .build()
      )
    }

  private fun <T> settle(task: Task<T>, promise: Promise, convert: (T) -> Any?) {
    task
      .addOnSuccessListener { promise.resolve(convert(it)) }
      .addOnFailureListener { promise.reject("ERR_TRANSLATION", it.message, it) }
  }
}
