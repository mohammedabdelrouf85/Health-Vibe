package com.healthvibe.health_vibe_mobile

import android.app.KeyguardManager
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import androidx.annotation.RequiresApi
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "healthvibe/biometric").setMethodCallHandler { call, result ->
            when (call.method) {
                "isAvailable" -> result.success(canLock())
                "unlock" ->
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && canLock()) {
                        unlock(call.arguments as? String ?: "Health Vibe AI", result)
                    } else {
                        result.success(false)
                    }
                else -> result.notImplemented()
            }
        }
    }

    // The combined "biometric or screen lock" prompt starts with Android 10.
    private fun canLock(): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            getSystemService(KeyguardManager::class.java).isDeviceSecure

    @RequiresApi(Build.VERSION_CODES.Q)
    private fun unlock(title: String, result: MethodChannel.Result) {
        val builder = BiometricPrompt.Builder(this).setTitle(title)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setAllowedAuthenticators(
                BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL
            )
        } else {
            @Suppress("DEPRECATION")
            builder.setDeviceCredentialAllowed(true)
        }
        builder.build().authenticate(CancellationSignal(), mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult?) = result.success(true)
            override fun onAuthenticationError(code: Int, message: CharSequence?) = result.success(false)
        })
    }
}
