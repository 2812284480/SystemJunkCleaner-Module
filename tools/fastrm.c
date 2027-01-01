/*
 * fastrm - 并行批量删除工具（Android / Magisk 模块用）
 *
 * 用法: fastrm [-s MAX_KB] [-j THREADS] DIR...
 *   -s MAX_KB  只删除小于 MAX_KB 的普通文件（0 或不传 = 不限）
 *   -j THREADS 并发线程数（默认 4）
 *
 * 行为等价于:
 *   find DIR -type f -size -MAXk -delete
 *   find DIR -type d -empty -delete
 * 但用 dirfd + unlinkat 避免每个文件重复解析完整路径，并按顶层目录并行。
 * 不跟随符号链接，不删除非普通文件（与 find -type f 一致）。
 */
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static unsigned long long g_max_bytes = 0; /* 0 = 不限 */
static int g_threads = 4;

static pthread_mutex_t g_lock = PTHREAD_MUTEX_INITIALIZER;
static unsigned long long g_files = 0;
static unsigned long long g_bytes = 0;

static char **g_paths = NULL;
static int g_npaths = 0;
static int g_next = 0;

static void add_stat(unsigned long long n, unsigned long long b)
{
    pthread_mutex_lock(&g_lock);
    g_files += n;
    g_bytes += b;
    pthread_mutex_unlock(&g_lock);
}

static void clean_dir(const char *path)
{
    DIR *d = opendir(path);
    if (!d)
        return;

    int dfd = dirfd(d);
    struct dirent *e;
    unsigned long long files = 0, bytes = 0;

    while ((e = readdir(d))) {
        const char *name = e->d_name;
        if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0')))
            continue;

        if (e->d_type == DT_DIR) {
            char sub[4096];
            int n = snprintf(sub, sizeof(sub), "%s/%s", path, name);
            if (n > 0 && (size_t)n < sizeof(sub))
                clean_dir(sub);
            continue;
        }

        /* 只处理普通文件；符号链接、设备、套接字等保持原样 */
        if (e->d_type != DT_REG && e->d_type != DT_UNKNOWN)
            continue;

        struct stat st;
        if (fstatat(dfd, name, &st, AT_SYMLINK_NOFOLLOW) != 0)
            continue;
        if (!S_ISREG(st.st_mode))
            continue;
        if (g_max_bytes > 0 && (unsigned long long)st.st_size >= g_max_bytes)
            continue;

        if (unlinkat(dfd, name, 0) == 0) {
            files++;
            bytes += (unsigned long long)st.st_size;
        }
    }

    closedir(d);
    rmdir(path);
    add_stat(files, bytes);
}

static void *worker(void *arg)
{
    (void)arg;
    for (;;) {
        pthread_mutex_lock(&g_lock);
        int i = (g_next < g_npaths) ? g_next++ : -1;
        pthread_mutex_unlock(&g_lock);
        if (i < 0)
            break;
        clean_dir(g_paths[i]);
    }
    return NULL;
}

int main(int argc, char **argv)
{
    int opt;
    while ((opt = getopt(argc, argv, "s:j:")) != -1) {
        switch (opt) {
        case 's':
            g_max_bytes = strtoull(optarg, NULL, 10) * 1024ULL;
            break;
        case 'j':
            g_threads = atoi(optarg);
            if (g_threads < 1)
                g_threads = 1;
            if (g_threads > 64)
                g_threads = 64;
            break;
        default:
            fprintf(stderr, "usage: fastrm [-s MAX_KB] [-j THREADS] DIR...\n");
            return 2;
        }
    }

    g_paths = argv + optind;
    g_npaths = argc - optind;
    if (g_npaths <= 0) {
        fprintf(stderr, "usage: fastrm [-s MAX_KB] [-j THREADS] DIR...\n");
        return 2;
    }

    pthread_t th[64];
    int n = g_threads < g_npaths ? g_threads : g_npaths;
    for (int i = 0; i < n; i++)
        pthread_create(&th[i], NULL, worker, NULL);
    for (int i = 0; i < n; i++)
        pthread_join(th[i], NULL);

    printf("files=%llu bytes=%llu\n", g_files, g_bytes);
    return 0;
}
