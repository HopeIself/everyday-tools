package org.everydaytools.restcue;

import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;

public final class LockAdmin extends DeviceAdminReceiver {
    static ComponentName component(Context context) {
        return new ComponentName(context, LockAdmin.class);
    }

    static boolean enabled(Context context) {
        DevicePolicyManager policy = context.getSystemService(DevicePolicyManager.class);
        return policy != null && policy.isAdminActive(component(context));
    }
}
