package com.jamrack;

import android.app.Activity;
import android.view.WindowManager;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;

public class ScreenSecureModule extends ReactContextBaseJavaModule {

    public ScreenSecureModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @Override
    public String getName() {
        return "ScreenSecureModule";
    }

    @ReactMethod
    void getString(Promise promise) {
        promise.resolve("Hello from JamRack!");
    }

@ReactMethod
public void enableSecure() {
    Activity currentActivity = getCurrentActivity();
    if (currentActivity != null) {
        currentActivity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                currentActivity.getWindow().setFlags(
                    WindowManager.LayoutParams.FLAG_SECURE,
                    WindowManager.LayoutParams.FLAG_SECURE
                );
            }
        });
    }
}

  @ReactMethod
    public void disableSecure() {
        Activity currentActivity = getCurrentActivity();
        if (currentActivity != null) {
            currentActivity.runOnUiThread(() -> 
                currentActivity.getWindow().clearFlags(
                    WindowManager.LayoutParams.FLAG_SECURE
                )
            );
        }
    }
}