package android.os;
import java.util.concurrent.*;
public class Handler {
    private static final BlockingQueue<Runnable> tasks = new LinkedBlockingQueue<>();
    public Handler(Looper looper) {}
    public boolean post(Runnable task) { return tasks.add(task); }
    public static void next() throws InterruptedException {
        Runnable task = tasks.poll(5, TimeUnit.SECONDS);
        if (task == null) throw new AssertionError("Missing callback");
        task.run();
    }
}
