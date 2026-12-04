#include <jni.h>
#include <android/native_window_jni.h>
#include <EGL/egl.h>
#include <EGL/eglext.h>
#include <GLES2/gl2.h>
#include <dlfcn.h>
#include <time.h>
#include <algorithm>
#include <cerrno>
#include <cmath>
#include <cstdint>
#include <deque>
#include <vector>

namespace {
int64_t nowNs() {
    timespec t{};
    clock_gettime(CLOCK_MONOTONIC, &t);
    return int64_t(t.tv_sec) * 1000000000 + t.tv_nsec;
}

void waitUntil(int64_t deadline) {
    const timespec t{static_cast<time_t>(deadline / 1000000000), static_cast<long>(deadline % 1000000000)};
    while (clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, nullptr) == EINTR) {}
}

struct Window {
    ANativeWindow *window = nullptr;
    EGLDisplay display = EGL_NO_DISPLAY;
    EGLContext context = EGL_NO_CONTEXT;
    EGLSurface surface = EGL_NO_SURFACE;

    bool open(JNIEnv *env, jobject javaSurface) {
        window = ANativeWindow_fromSurface(env, javaSurface);
        if (!window) return false;
        display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
        if (display == EGL_NO_DISPLAY || !eglInitialize(display, nullptr, nullptr)) return false;
        const EGLint attrs[] = {EGL_SURFACE_TYPE, EGL_WINDOW_BIT, EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_DEPTH_SIZE, 0, EGL_NONE};
        EGLConfig config{};
        EGLint count = 0;
        if (!eglChooseConfig(display, attrs, &config, 1, &count) || !count) return false;
        const EGLint es[] = {EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE};
        context = eglCreateContext(display, config, EGL_NO_CONTEXT, es);
        surface = eglCreateWindowSurface(display, config, window, nullptr);
        return context != EGL_NO_CONTEXT && surface != EGL_NO_SURFACE && eglMakeCurrent(display, surface, surface, context);
    }
    ~Window() {
        if (display != EGL_NO_DISPLAY) {
            eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
            if (surface != EGL_NO_SURFACE) eglDestroySurface(display, surface);
            if (context != EGL_NO_CONTEXT) eglDestroyContext(display, context);
            eglTerminate(display);
            eglReleaseThread();
        }
        if (window) ANativeWindow_release(window);
    }
};

template<class T> T proc(const char *name) { return reinterpret_cast<T>(eglGetProcAddress(name)); }

struct PresentTimes {
    Window &w;
    PFNEGLGETNEXTFRAMEIDANDROIDPROC next = proc<PFNEGLGETNEXTFRAMEIDANDROIDPROC>("eglGetNextFrameIdANDROID");
    PFNEGLGETFRAMETIMESTAMPSANDROIDPROC get = proc<PFNEGLGETFRAMETIMESTAMPSANDROIDPROC>("eglGetFrameTimestampsANDROID");
    std::deque<EGLuint64KHR> pending;
    std::vector<int64_t> valid;
    bool supported;

    explicit PresentTimes(Window &window) : w(window) {
        auto supports = proc<PFNEGLGETFRAMETIMESTAMPSUPPORTEDANDROIDPROC>("eglGetFrameTimestampSupportedANDROID");
        supported = next && get && supports &&
            eglSurfaceAttrib(w.display, w.surface, EGL_TIMESTAMPS_ANDROID, EGL_TRUE) &&
            supports(w.display, w.surface, EGL_DISPLAY_PRESENT_TIME_ANDROID);
    }
    void poll(bool drain) {
        while (pending.size() > (drain ? 0u : 4u)) {
            EGLnsecsANDROID time = 0;
            const EGLint what = EGL_DISPLAY_PRESENT_TIME_ANDROID;
            const auto ok = get(w.display, w.surface, pending.front(), 1, &what, &time);
            if (ok && time == EGL_TIMESTAMP_PENDING_ANDROID && pending.size() < 48) break;
            if (ok && time > 0) valid.push_back(time);
            pending.pop_front();
        }
    }
};
}

extern "C" JNIEXPORT jdoubleArray JNICALL
Java_game_milkwa_echovalley_EglProbe_measure(JNIEnv *env, jobject self, jobject javaSurface, jint fps, jint interval) {
    Window w;
    if (!w.open(env, javaSurface)) return nullptr;
    const auto cls = env->GetObjectClass(self);
    const auto active = env->GetMethodID(cls, "isRunning", "()Z");
    const auto rendererField = env->GetFieldID(cls, "renderer", "Ljava/lang/String;");
    auto glName = reinterpret_cast<const char *>(glGetString(GL_RENDERER));
    env->SetObjectField(self, rendererField, env->NewStringUTF(glName ? glName : ""));
    using SetRate = int32_t (*)(ANativeWindow *, float, int8_t, int8_t);
    void *androidLib = dlopen("libandroid.so", RTLD_NOW | RTLD_LOCAL);
    auto setRate = reinterpret_cast<SetRate>(dlsym(androidLib ? androidLib : RTLD_DEFAULT, "ANativeWindow_setFrameRateWithChangeStrategy"));
    using SetRate30 = int32_t (*)(ANativeWindow *, float, int8_t);
    auto setRate30 = reinterpret_cast<SetRate30>(dlsym(androidLib ? androidLib : RTLD_DEFAULT, "ANativeWindow_setFrameRate"));
    // The API-31 enum is not available when compiling the API-26 fallback.
    constexpr int8_t changeFrameRateAlways = 1;
    const int vote = setRate ? setRate(w.window, float(fps), ANATIVEWINDOW_FRAME_RATE_COMPATIBILITY_DEFAULT, changeFrameRateAlways)
        : setRate30 ? setRate30(w.window, float(fps), ANATIVEWINDOW_FRAME_RATE_COMPATIBILITY_DEFAULT) : -999;
    const int voteApi = setRate ? 31 : setRate30 ? 30 : 0;
    if (androidLib) dlclose(androidLib);
    const bool swapAccepted = eglSwapInterval(w.display, interval);
    PresentTimes times(w);
    auto presentation = proc<PFNEGLPRESENTATIONTIMEANDROIDPROC>("eglPresentationTimeANDROID");
    EGLint width = 0, height = 0;
    eglQuerySurface(w.display, w.surface, EGL_WIDTH, &width);
    eglQuerySurface(w.display, w.surface, EGL_HEIGHT, &height);
    const int64_t step = llround(1e9 / fps), start = nowNs(), warm = start + 1500000000, end = warm + 6500000000;
    int64_t next = start, swapTotal = 0, first = 0, last = 0;
    int number = 0, submitted = 0, swapErrors = 0;
    while (nowNs() < end && env->CallBooleanMethod(self, active)) {
        waitUntil(next);
        const int64_t before = nowNs();
        const bool sampled = before >= warm && before < end;
        glDisable(GL_SCISSOR_TEST);
        glClearColor(0.11f, 0.20f, 0.18f, 1.0f);
        glClear(GL_COLOR_BUFFER_BIT);
        glEnable(GL_SCISSOR_TEST);
        glScissor((number * 11) % std::max(1, width), 0, std::max(12, width / 22), height);
        glClearColor(0.96f, 0.77f, 0.32f, 1.0f);
        glClear(GL_COLOR_BUFFER_BIT);
        EGLuint64KHR id = 0;
        const bool tracked = sampled && times.supported && times.next(w.display, w.surface, &id);
        if (presentation) presentation(w.display, w.surface, before);
        const int64_t swapStart = nowNs();
        if (!eglSwapBuffers(w.display, w.surface)) { ++swapErrors; break; }
        const int64_t done = nowNs();
        if (sampled) {
            if (!submitted) first = done;
            ++submitted; last = done; swapTotal += done - swapStart;
            if (tracked) times.pending.push_back(id);
        }
        times.poll(false);
        ++number;
        next += step;
        if (next < done - step) next += ((done - next) / step) * step;
    }
    const int64_t flushEnd = nowNs() + 180000000;
    while (!times.pending.empty() && nowNs() < flushEnd && env->CallBooleanMethod(self, active)) {
        times.poll(true);
        if (!times.pending.empty()) waitUntil(nowNs() + 3000000);
    }
    auto &v = times.valid;
    std::sort(v.begin(), v.end());
    v.erase(std::unique(v.begin(), v.end()), v.end());
    double presentRate = -1, p95 = -1;
    if (v.size() > 1) {
        presentRate = (v.size() - 1.0) * 1e9 / (v.back() - v.front());
        std::vector<int64_t> gaps;
        for (size_t i = 1; i < v.size(); ++i) gaps.push_back(v[i] - v[i-1]);
        std::sort(gaps.begin(), gaps.end());
        p95 = gaps[static_cast<size_t>(std::ceil(.95 * gaps.size())) - 1] / 1e6;
    }
    double result[] = {double(submitted), last > first ? (submitted - 1.0) * 1e9 / (last-first) : 0,
        double(times.supported), double(v.size()), presentRate, p95, submitted ? swapTotal / (submitted * 1e6) : 0,
        double(width), double(height), double(vote), double(swapAccepted), double(swapErrors), double(first), double(last), double(voteApi)};
    auto out = env->NewDoubleArray(sizeof(result) / sizeof(result[0]));
    env->SetDoubleArrayRegion(out, 0, sizeof(result) / sizeof(result[0]), result);
    return out;
}
