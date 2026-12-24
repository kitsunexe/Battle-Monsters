package io.github.kitsunexe.battlemonsters;

import android.content.Context;
import android.util.Log;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Holt beim Start die neueste Spieldatei von GitHub. Ohne Internet bleibt die vorhandene. */
final class Updater {
    private static final String TAG = "BattleMonsters";
    private static final int ANSWER_MS = 6000, STALL_MS = 15000;

    static File gameFile(Context c) { return new File(c.getNoBackupFilesDir(), "battle-monsters.html"); }

    /** Die geladene Version, sonst die aus der APK. */
    static InputStream openGame(Context c) throws IOException {
        File f = gameFile(c);
        return f.exists() ? new FileInputStream(f) : c.getAssets().open("battle-monsters.html");
    }

    /** Wirft nie. Laeuft in einem eigenen Thread. */
    static synchronized void run(Context c, Runnable onFound) {
        // Liegt neben der Spieldatei, damit nach einer wiederhergestellten Sicherung beides zusammenpasst.
        File stateFile = new File(c.getNoBackupFilesDir(), "update.txt"), temp = new File(c.getNoBackupFilesDir(), "neu.tmp");
        HttpURLConnection con = null;
        try {
            String etag = "";
            if (gameFile(c).exists() && stateFile.exists())
                try (InputStream in = new FileInputStream(stateFile)) { etag = new String(readAll(in), StandardCharsets.UTF_8); }
            con = (HttpURLConnection) new URL(c.getString(R.string.update_url)).openConnection();
            con.setConnectTimeout(ANSWER_MS);
            con.setReadTimeout(STALL_MS);
            con.setUseCaches(false);
            if (!etag.isEmpty()) con.setRequestProperty("If-None-Match", etag);
            int code = con.getResponseCode();
            if (code == 304) { Log.i(TAG, "Keine neue Version"); return; }
            if (code != 200) throw new IOException("GitHub antwortet mit " + code);
            onFound.run();
            byte[] data;
            try (InputStream in = con.getInputStream()) { data = readAll(in); }
            if (!looksComplete(data)) throw new IOException("Die geladene Datei ist unvollstaendig");
            write(temp, data);
            if (!temp.renameTo(gameFile(c))) throw new IOException("Die neue Datei liess sich nicht einsetzen");
            String now = con.getHeaderField("ETag");
            write(stateFile, (now == null ? "" : now).getBytes(StandardCharsets.UTF_8));
            Log.i(TAG, "Neue Version eingesetzt, " + data.length + " Bytes");
        } catch (Exception e) {
            Log.w(TAG, "Kein Update: " + e);
            temp.delete();
        } finally { if (con != null) con.disconnect(); }
    }

    /** Nur eine vollstaendige Spieldatei darf die alte ersetzen. */
    static boolean looksComplete(byte[] d) {
        if (d.length < 1000000) return false;
        String head = new String(d, 0, 5000, StandardCharsets.UTF_8), end = new String(d, d.length - 200, 200, StandardCharsets.UTF_8);
        return head.contains("<title>Battle Monsters") && end.trim().endsWith("</html>");
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20);
        byte[] b = new byte[1 << 16];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        return out.toByteArray();
    }

    private static void write(File f, byte[] data) throws IOException {
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(data); out.getFD().sync(); }
    }
}
