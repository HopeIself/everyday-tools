package org.everydaytools.restcue;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.ImageFormat;
import android.graphics.PointF;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Size;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.face.Face;
import com.google.mlkit.vision.face.FaceDetection;
import com.google.mlkit.vision.face.FaceDetector;
import com.google.mlkit.vision.face.FaceDetectorOptions;
import com.google.mlkit.vision.face.FaceLandmark;
import java.util.Collections;
import java.util.List;

/** Short, cancellable front-camera bursts. Frames never leave the ML Kit task. */
final class FaceProbe {
    interface Listener { void eyes(double dx, double dy, int extraTurns); }
    private final CameraManager cameras;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Listener listener;
    private FaceDetector detector;
    private Burst current;
    private long nextAttempt;
    private boolean disposed;
    String note = "";

    FaceProbe(Context context, Listener listener) {
        cameras = context.getSystemService(CameraManager.class);
        this.listener = listener;
    }

    boolean scanning() { return current != null; }

    @SuppressLint("MissingPermission")
    void request() {
        long now = SystemClock.elapsedRealtime();
        if (disposed || current != null || now < nextAttempt) return;
        nextAttempt = now + 14_000;
        note = "";
        try {
            for (String id : cameras.getCameraIdList()) {
                CameraCharacteristics specs = cameras.getCameraCharacteristics(id);
                if (!Integer.valueOf(CameraCharacteristics.LENS_FACING_FRONT)
                        .equals(specs.get(CameraCharacteristics.LENS_FACING))) continue;
                StreamConfigurationMap streams = specs.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
                if (streams == null) continue;
                Size size = chooseSize(streams.getOutputSizes(ImageFormat.YUV_420_888));
                Integer orientation = specs.get(CameraCharacteristics.SENSOR_ORIENTATION);
                if (size == null || orientation == null) continue;
                if (detector == null) detector = FaceDetection.getClient(new FaceDetectorOptions.Builder()
                        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
                        .setMinFaceSize(0.15f).build());
                current = new Burst(size, orientation);
                main.postDelayed(current.timeout, 4_500);
                cameras.openCamera(id, current, main);
                return;
            }
            note = "没有可用的前摄，继续用倾角判断";
        } catch (Exception e) {
            note = "前摄暂时不可用，继续用倾角判断";
            cancel();
        }
    }

    private static Size chooseSize(Size[] sizes) {
        if (sizes == null || sizes.length == 0) return null;
        Size best = sizes[0];
        for (Size s : sizes) {
            if (Math.abs(s.getWidth()*s.getHeight() - 640*480)
                    < Math.abs(best.getWidth()*best.getHeight() - 640*480)) best = s;
        }
        return best;
    }

    void cancel() {
        if (current != null) current.finish();
    }

    void close() {
        disposed = true;
        cancel();
        if (detector != null) detector.close();
    }

    private final class Burst extends CameraDevice.StateCallback {
        final ImageReader reader;
        final int sensorOrientation;
        final Runnable timeout = () -> fail("这次未看清双眼，继续用倾角判断");
        CameraDevice device;
        CameraCaptureSession session;
        boolean ended, processing;
        int frames;
        long nextFrame;

        Burst(Size size, int orientation) {
            sensorOrientation = orientation;
            reader = ImageReader.newInstance(size.getWidth(), size.getHeight(), ImageFormat.YUV_420_888, 3);
            reader.setOnImageAvailableListener(this::onImage, main);
        }

        @Override public void onOpened(CameraDevice opened) {
            if (ended) { opened.close(); return; }
            device = opened;
            try {
                opened.createCaptureSession(Collections.singletonList(reader.getSurface()),
                        new CameraCaptureSession.StateCallback() {
                            @Override public void onConfigureFailed(CameraCaptureSession failed) {
                                fail("前摄暂时不可用，继续用倾角判断");
                            }
                            @Override public void onConfigured(CameraCaptureSession configured) {
                                if (ended) { configured.close(); return; }
                                session = configured;
                                try {
                                    CaptureRequest.Builder request = opened.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
                                    request.addTarget(reader.getSurface());
                                    configured.setRepeatingRequest(request.build(), null, main);
                                } catch (Exception e) { fail("前摄暂时不可用，继续用倾角判断"); }
                            }
                        }, main);
            } catch (Exception e) { fail("前摄暂时不可用，继续用倾角判断"); }
        }

        @Override public void onDisconnected(CameraDevice opened) {
            opened.close();
            fail("前摄被占用，继续用倾角判断");
        }

        @Override public void onError(CameraDevice opened, int error) { onDisconnected(opened); }

        void onImage(ImageReader source) {
            if (ended) return;
            Image image = source.acquireLatestImage();
            if (image == null) return;
            long now = SystemClock.elapsedRealtime();
            if (processing || now < nextFrame) { image.close(); return; }
            processing = true;
            nextFrame = now + 320;
            int extra = frames++ % 4;
            try {
                InputImage input = InputImage.fromMediaImage(image, (sensorOrientation + extra*90) % 360);
                detector.process(input).addOnCompleteListener(task -> {
                    try {
                        if (!ended && task.isSuccessful()) readEyes(task.getResult(), extra);
                    } finally {
                        image.close();
                        processing = false;
                        if (ended) reader.close();
                    }
                });
            } catch (RuntimeException e) {
                image.close();
                processing = false;
                fail("这次未能分析画面，继续用倾角判断");
            }
        }

        void readEyes(List<Face> faces, int extra) {
            if (faces == null || faces.size() != 1) return;
            Face face = faces.get(0);
            FaceLandmark left = face.getLandmark(FaceLandmark.LEFT_EYE);
            FaceLandmark right = face.getLandmark(FaceLandmark.RIGHT_EYE);
            if (left == null || right == null || Math.abs(face.getHeadEulerAngleY()) > 38) return;
            PointF a = left.getPosition(), b = right.getPosition();
            if (Math.hypot(a.x-b.x, a.y-b.y) < 10) return;
            listener.eyes(a.x-b.x, a.y-b.y, extra);
            note = "";
            finish();
        }

        void fail(String reason) {
            if (!ended) { note = reason; finish(); }
        }

        void finish() {
            if (ended) return;
            ended = true;
            if (current == this) current = null;
            main.removeCallbacks(timeout);
            reader.setOnImageAvailableListener(null, null);
            if (session != null) session.close();
            if (device != null) device.close();
            if (!processing) reader.close();
        }
    }
}
