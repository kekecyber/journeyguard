/**
 * Registers ACTION_USER_PRESENT receiver that writes a marker file under Context.filesDir.
 * JS reads the same path via expo-file-system documentDirectory (same location on Android).
 *
 * This implements “smart activation” on unlock without misleading notification content.
 */
// Correct way for Expo SDK 52+
const {
  withAndroidManifest,
  withDangerousMod,
  AndroidConfig,     // if you still need it
} = require('expo/config-plugins');

const fs = require('fs');
const path = require('path');

function addReceiverToManifest(config) {
  return withAndroidManifest(config, async (cfg) => {
    const manifest = cfg.modResults;
    const application = manifest.manifest.application[0];
    if (!application.receiver) {
      application.receiver = [];
    }

    const receiverName = '.UserPresentReceiver';
    const exists = application.receiver.some(
      (r) => r.$?.['android:name'] === receiverName,
    );
    if (!exists) {
      application.receiver.push({
        $: {
          'android:name': receiverName,
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.intent.action.USER_PRESENT' } }],
          },
        ],
      });
    }

    return cfg;
  });
}

function writeKotlinReceiver(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const packageName =
        cfg.android?.package ?? cfg.android?.packageName ?? 'com.journeyguard.app';
      const pkgPath = packageName.replace(/\./g, path.sep);
      const projectRoot = cfg.modRequest.platformProjectRoot;
      const dir = path.join(projectRoot, 'app', 'src', 'main', 'java', pkgPath);
      fs.mkdirSync(dir, { recursive: true });

      const kotlin = `package ${packageName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.io.File

/**
 * Screen unlock hook (ACTION_USER_PRESENT).
 * Writes a timestamp so JS can restart safety recording after prebuild policy / process restarts.
 */
class UserPresentReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action != Intent.ACTION_USER_PRESENT) return
    try {
      File(context.filesDir, ".journeyguard_user_present")
        .writeText(System.currentTimeMillis().toString())
    } catch (_: Exception) {
    }
  }
}
`;

      fs.writeFileSync(path.join(dir, 'UserPresentReceiver.kt'), kotlin);
      return cfg;
    },
  ]);
}

module.exports = function withUserPresentReceiver(config) {
  config = addReceiverToManifest(config);
  config = writeKotlinReceiver(config);
  return config;
};
