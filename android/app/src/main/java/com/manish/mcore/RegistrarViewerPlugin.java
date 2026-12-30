package com.manish.mcore;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

@CapacitorPlugin(name = "RegistrarViewer")
public class RegistrarViewerPlugin extends Plugin {

    private static class PanEntry {
        final String id;
        final String label;
        final String pan;

        PanEntry(String id, String label, String pan) {
            this.id = id;
            this.label = label;
            this.pan = pan;
        }
    }

    private int dp(Context ctx, float value) {
        return Math.round(
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                ctx.getResources().getDisplayMetrics()
            )
        );
    }

    private GradientDrawable pillBackground(int fillColor, int strokeColor, int strokeWidthPx, float radiusPx) {
        GradientDrawable gd = new GradientDrawable();
        gd.setShape(GradientDrawable.RECTANGLE);
        gd.setCornerRadius(radiusPx);
        gd.setColor(fillColor);
        gd.setStroke(strokeWidthPx, strokeColor);
        return gd;
    }

    private void copyAndFillPan(
        Context ctx,
        WebView webView,
        PanEntry selected,
        List<PanEntry> allPans,
        List<TextView> chipViews
    ) {
        ClipboardManager clipboard = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard != null) {
            clipboard.setPrimaryClip(ClipData.newPlainText("PAN", selected.pan));
        }

        float radius = dp(ctx, 999);
        int strokePx = Math.max(1, dp(ctx, 1));
        for (int i = 0; i < chipViews.size(); i++) {
            TextView tv = chipViews.get(i);
            PanEntry item = allPans.get(i);
            boolean isActive = item.pan.equals(selected.pan);
            if (isActive) {
                tv.setText(item.label + " · Copied ✓");
                tv.setTextColor(Color.parseColor("#1A1202"));
                tv.setBackground(
                    pillBackground(
                        Color.parseColor("#E5C45A"),
                        Color.parseColor("#FBF0C4"),
                        strokePx,
                        radius
                    )
                );
            } else {
                tv.setText(item.label + " · Copy");
                tv.setTextColor(Color.parseColor("#F3DC8A"));
                tv.setBackground(
                    pillBackground(
                        Color.parseColor("#103627"),
                        Color.parseColor("#5C4B1B"),
                        strokePx,
                        radius
                    )
                );
            }
        }

        // Best-effort convenience fill for visible PAN input fields (never touches CAPTCHAs or submits)
        String safePan = selected.pan.replaceAll("[^A-Z0-9]", "");
        String js =
            "(function(){try{" +
            "var inputs=document.querySelectorAll('input[type=\"text\"],input:not([type])');" +
            "for(var i=0;i<inputs.length;i++){" +
            "var el=inputs[i];" +
            "if(el.offsetParent===null)continue;" +
            "var hint=((el.id||'')+' '+(el.name||'')+' '+(el.placeholder||'')).toLowerCase();" +
            "if(hint.indexOf('pan')!==-1||hint.indexOf('txtstat')!==-1||el.maxLength===10){" +
            "el.focus();el.value='" + safePan + "';" +
            "el.dispatchEvent(new Event('input',{bubbles:true}));" +
            "el.dispatchEvent(new Event('change',{bubbles:true}));" +
            "break;}}" +
            "}catch(e){}})();";
        webView.evaluateJavascript(js, null);

        Toast.makeText(
            ctx,
            "Copied " + selected.label + "'s PAN — paste or enter CAPTCHA",
            Toast.LENGTH_SHORT
        ).show();
    }

    @SuppressLint("SetJavaScriptEnabled")
    @PluginMethod
    public void open(PluginCall call) {
        final String url = call.getString("url", "");
        final String title = call.getString("title", "Registrar Portal");
        final String activePan = call.getString("activePan", "");
        final JSArray pansJson = call.getArray("pans");

        if (url == null || url.trim().isEmpty()) {
            call.reject("Missing registrar URL");
            return;
        }

        final List<PanEntry> pans = new ArrayList<>();
        if (pansJson != null) {
            for (int i = 0; i < pansJson.length(); i++) {
                JSONObject obj = pansJson.optJSONObject(i);
                if (obj != null) {
                    String id = obj.optString("id", String.valueOf(i));
                    String label = obj.optString("label", "Account");
                    String pan = obj.optString("pan", "");
                    if (!pan.isEmpty()) {
                        pans.add(new PanEntry(id, label, pan));
                    }
                }
            }
        }

        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            Dialog dialog = new Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar);
            Window window = dialog.getWindow();
            if (window != null) {
                window.setLayout(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                );
                window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
                window.setStatusBarColor(Color.parseColor("#082017"));
                window.setNavigationBarColor(Color.parseColor("#082017"));
            }

            LinearLayout root = new LinearLayout(activity);
            root.setOrientation(LinearLayout.VERTICAL);
            root.setBackgroundColor(Color.parseColor("#082017"));
            root.setFitsSystemWindows(true);

            // 1. Top Toolbar
            LinearLayout toolbar = new LinearLayout(activity);
            toolbar.setOrientation(LinearLayout.HORIZONTAL);
            toolbar.setGravity(Gravity.CENTER_VERTICAL);
            toolbar.setPadding(dp(activity, 12), dp(activity, 10), dp(activity, 12), dp(activity, 10));
            toolbar.setBackgroundColor(Color.parseColor("#082017"));

            TextView backBtn = new TextView(activity);
            backBtn.setText("‹ Back");
            backBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            backBtn.setTypeface(Typeface.DEFAULT_BOLD);
            backBtn.setTextColor(Color.parseColor("#F3DC8A"));
            backBtn.setPadding(dp(activity, 12), dp(activity, 6), dp(activity, 14), dp(activity, 6));
            backBtn.setBackground(
                pillBackground(
                    Color.parseColor("#153A2B"),
                    Color.parseColor("#6E581F"),
                    Math.max(1, dp(activity, 1)),
                    dp(activity, 999)
                )
            );
            backBtn.setOnClickListener(v -> dialog.dismiss());
            toolbar.addView(backBtn);

            TextView titleView = new TextView(activity);
            titleView.setText(title);
            titleView.setSingleLine(true);
            titleView.setGravity(Gravity.CENTER);
            titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            titleView.setTypeface(Typeface.DEFAULT_BOLD);
            titleView.setTextColor(Color.parseColor("#F7F2E6"));
            LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
            );
            titleLp.setMargins(dp(activity, 8), 0, dp(activity, 8), 0);
            toolbar.addView(titleView, titleLp);

            final WebView webView = new WebView(activity);

            TextView reloadBtn = new TextView(activity);
            reloadBtn.setText("↻");
            reloadBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
            reloadBtn.setTypeface(Typeface.DEFAULT_BOLD);
            reloadBtn.setTextColor(Color.parseColor("#F3DC8A"));
            reloadBtn.setGravity(Gravity.CENTER);
            int iconBtnSize = dp(activity, 32);
            reloadBtn.setBackground(
                pillBackground(
                    Color.parseColor("#103627"),
                    Color.parseColor("#5C4B1B"),
                    Math.max(1, dp(activity, 1)),
                    dp(activity, 999)
                )
            );
            reloadBtn.setOnClickListener(v -> webView.reload());
            LinearLayout.LayoutParams reloadLp = new LinearLayout.LayoutParams(iconBtnSize, iconBtnSize);
            reloadLp.setMarginEnd(dp(activity, 6));
            toolbar.addView(reloadBtn, reloadLp);

            TextView externalBtn = new TextView(activity);
            externalBtn.setText("↗");
            externalBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            externalBtn.setTypeface(Typeface.DEFAULT_BOLD);
            externalBtn.setTextColor(Color.parseColor("#F3DC8A"));
            externalBtn.setGravity(Gravity.CENTER);
            externalBtn.setBackground(
                pillBackground(
                    Color.parseColor("#103627"),
                    Color.parseColor("#5C4B1B"),
                    Math.max(1, dp(activity, 1)),
                    dp(activity, 999)
                )
            );
            externalBtn.setOnClickListener(v -> {
                String currentUrl = webView.getUrl() != null ? webView.getUrl() : url;
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(currentUrl));
                activity.startActivity(browserIntent);
            });
            toolbar.addView(externalBtn, new LinearLayout.LayoutParams(iconBtnSize, iconBtnSize));

            root.addView(toolbar);

            // Thin gold divider
            View divider = new View(activity);
            divider.setBackgroundColor(Color.parseColor("#33D4AF37"));
            root.addView(
                divider,
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(activity, 1)))
            );

            // 2. Pinned Multi-PAN Switcher Bar
            final List<TextView> chipViews = new ArrayList<>();
            if (!pans.isEmpty()) {
                LinearLayout panBarWrap = new LinearLayout(activity);
                panBarWrap.setOrientation(LinearLayout.HORIZONTAL);
                panBarWrap.setGravity(Gravity.CENTER_VERTICAL);
                panBarWrap.setBackgroundColor(Color.parseColor("#0B281D"));
                panBarWrap.setPadding(dp(activity, 12), dp(activity, 7), dp(activity, 12), dp(activity, 7));

                TextView panHint = new TextView(activity);
                panHint.setText("PAN:");
                panHint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
                panHint.setTypeface(Typeface.DEFAULT_BOLD);
                panHint.setTextColor(Color.parseColor("#A7B8AE"));
                panHint.setPadding(0, 0, dp(activity, 8), 0);
                panBarWrap.addView(panHint);

                HorizontalScrollView scroll = new HorizontalScrollView(activity);
                scroll.setHorizontalScrollBarEnabled(false);

                LinearLayout chipsRow = new LinearLayout(activity);
                chipsRow.setOrientation(LinearLayout.HORIZONTAL);
                chipsRow.setGravity(Gravity.CENTER_VERTICAL);

                for (int i = 0; i < pans.size(); i++) {
                    final PanEntry entry = pans.get(i);
                    TextView chip = new TextView(activity);
                    chip.setText(entry.label + " · Copy");
                    chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                    chip.setTypeface(Typeface.DEFAULT_BOLD);
                    chip.setTextColor(Color.parseColor("#F3DC8A"));
                    chip.setPadding(dp(activity, 11), dp(activity, 5), dp(activity, 11), dp(activity, 5));
                    chip.setBackground(
                        pillBackground(
                            Color.parseColor("#103627"),
                            Color.parseColor("#5C4B1B"),
                            Math.max(1, dp(activity, 1)),
                            dp(activity, 999)
                        )
                    );
                    chip.setOnClickListener(v -> copyAndFillPan(activity, webView, entry, pans, chipViews));

                    LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    );
                    if (i < pans.size() - 1) {
                        chipLp.setMarginEnd(dp(activity, 6));
                    }
                    chipsRow.addView(chip, chipLp);
                    chipViews.add(chip);
                }

                scroll.addView(chipsRow);
                panBarWrap.addView(
                    scroll,
                    new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                );
                root.addView(panBarWrap);
            }

            // 3. Loading Progress Bar
            final ProgressBar progressBar = new ProgressBar(
                activity,
                null,
                android.R.attr.progressBarStyleHorizontal
            );
            progressBar.setMax(100);
            root.addView(
                progressBar,
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(activity, 2))
            );

            // 4. Native Top-Level WebView (bypasses iframe X-Frame-Options restrictions)
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setLoadWithOverviewMode(true);
            settings.setUseWideViewPort(true);
            settings.setBuiltInZoomControls(true);
            settings.setDisplayZoomControls(false);
            settings.setSupportMultipleWindows(false);

            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);

            webView.setWebChromeClient(
                new WebChromeClient() {
                    @Override
                    public void onProgressChanged(WebView view, int newProgress) {
                        if (newProgress >= 100) {
                            progressBar.setVisibility(View.GONE);
                        } else {
                            progressBar.setVisibility(View.VISIBLE);
                            progressBar.setProgress(newProgress);
                        }
                    }
                }
            );

            webView.setWebViewClient(
                new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri target = request.getUrl();
                        String scheme = target != null ? target.getScheme() : null;
                        if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                            return false;
                        }
                        if (target != null) {
                            try {
                                Intent external = new Intent(Intent.ACTION_VIEW, target);
                                activity.startActivity(external);
                            } catch (Exception ignored) {}
                        }
                        return true;
                    }
                }
            );

            root.addView(
                webView,
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            );

            dialog.setContentView(root);

            dialog.setOnKeyListener((dlg, keyCode, event) -> {
                if (keyCode == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_UP) {
                    if (webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        dlg.dismiss();
                    }
                    return true;
                }
                return false;
            });

            dialog.setOnDismissListener(dlg -> {
                webView.stopLoading();
                root.removeView(webView);
                webView.destroy();
            });

            dialog.show();
            webView.loadUrl(url);

            // Pre-copy the active PAN (or first PAN) when opening
            if (!pans.isEmpty()) {
                PanEntry initial = pans.get(0);
                if (activePan != null && !activePan.isEmpty()) {
                    for (PanEntry p : pans) {
                        if (p.pan.equalsIgnoreCase(activePan)) {
                            initial = p;
                            break;
                        }
                    }
                }
                copyAndFillPan(activity, webView, initial, pans, chipViews);
            }

            call.resolve();
        });
    }

    @PluginMethod
    public void goBackMainWebView(PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null || bridge == null || bridge.getWebView() == null) {
            JSObject ret = new JSObject();
            ret.put("wentBack", false);
            call.resolve(ret);
            return;
        }

        activity.runOnUiThread(() -> {
            WebView mainWebView = bridge.getWebView();
            boolean canGo = mainWebView.canGoBack();
            if (canGo) {
                mainWebView.goBack();
            }
            JSObject ret = new JSObject();
            ret.put("wentBack", canGo);
            call.resolve(ret);
        });
    }
}
