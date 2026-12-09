package com.example

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import com.example.ui.theme.MyApplicationTheme

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        Scaffold(
          modifier = Modifier
            .fillMaxSize()
            .testTag("main_scaffold")
        ) { innerPadding ->
          NovaCalcScreen(
            modifier = Modifier
              .fillMaxSize()
              .padding(innerPadding)
          )
        }
      }
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun NovaCalcScreen(modifier: Modifier = Modifier) {
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  BackHandler(enabled = webViewRef != null) {
    webViewRef?.evaluateJavascript(
      """
      (function() {
        const hist = document.getElementById('history-drawer');
        const settings = document.getElementById('settings-modal');
        const tests = document.getElementById('test-results-modal');
        if (tests && !tests.classList.contains('hidden')) {
          tests.classList.add('hidden');
          return true;
        }
        if (settings && !settings.classList.contains('hidden')) {
          settings.classList.add('hidden');
          const overlay = document.getElementById('settings-overlay');
          if (overlay) overlay.classList.add('hidden');
          return true;
        }
        if (hist && !hist.classList.contains('closed')) {
          hist.classList.add('closed');
          const overlay = document.getElementById('history-overlay');
          if (overlay) overlay.classList.add('hidden');
          return true;
        }
        return false;
      })()
      """.trimIndent()
    ) { result ->
      if (result == "false" || result == "null") {
        if (webViewRef?.canGoBack() == true) {
          webViewRef?.goBack()
        }
      }
    }
  }

  AndroidView(
    modifier = modifier.testTag("calculator_webview"),
    factory = { context ->
      WebView(context).apply {
        layoutParams = ViewGroup.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT
        )
        setBackgroundColor(Color.parseColor("#0A0E17"))
        settings.apply {
          javaScriptEnabled = true
          domStorageEnabled = true
          allowFileAccess = true
          allowContentAccess = true
          useWideViewPort = true
          loadWithOverviewMode = true
        }
        webViewClient = WebViewClient()
        webChromeClient = WebChromeClient()
        loadUrl("file:///android_asset/index.html")
        webViewRef = this
      }
    }
  )
}

@Composable
fun Greeting(name: String, modifier: Modifier = Modifier) {
  androidx.compose.material3.Text(text = "Hello $name!", modifier = modifier)
}


