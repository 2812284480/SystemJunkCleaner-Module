#!/system/bin/sh
# tencent.cgi - 腾讯游戏 ano_tmp 目录枚举与清理
MODDIR=${MODDIR:-/data/adb/modules/system_junk_cleaner}
mode=$(echo "$QUERY_STRING"|tr '&' '\n'|awk -F= '$1=="mode"{print $2}'|head -1)
pkg=$(echo "$QUERY_STRING"|tr '&' '\n'|awk -F= '$1=="pkg"{print $2}'|head -1)
[ -z "$mode" ] && mode=list

echo "Content-Type: application/json"
echo ""

if [ "$mode" = "clean" ]; then
  WT=""
  [ -f "$MODDIR/config" ] && WT=$(grep "^WEB_TOKEN=" "$MODDIR/config" 2>/dev/null | head -1 | cut -d= -f2)
  if [ -n "$WT" ]; then
    tok=$(echo "$QUERY_STRING"|grep -o "token=[^&]*"|cut -d= -f2)
    if [ "$tok" != "$WT" ]; then
      echo '{"ok":false,"error":"未授权"}'
      exit 0
    fi
  fi
  case "$pkg" in
    ""|*[!A-Za-z0-9._]*|*..*) echo '{"ok":false,"error":"非法包名"}'; exit 0;;
  esac
  d="/data/user/0/$pkg/files/ano_tmp"
  if [ -L "$d" ]; then echo '{"ok":false,"error":"目录是符号链接，已拒绝"}'; exit 0; fi
  if [ ! -d "$d" ]; then echo '{"ok":false,"error":"ano_tmp 不存在"}'; exit 0; fi
  before=$(du -sk "$d" 2>/dev/null | awk '{print $1}')
  case "$before" in ''|*[!0-9]*) before=0;; esac
  rm -rf "$d" 2>/dev/null
  after=0
  if [ -d "$d" ]; then
    after=$(du -sk "$d" 2>/dev/null | awk '{print $1}')
    case "$after" in ''|*[!0-9]*) after=0;; esac
  fi
  freed=$((before-after)); [ "$freed" -lt 0 ] && freed=0
  if [ -d "$d" ]; then
    echo "{\"ok\":false,\"error\":\"部分文件未能删除\",\"freed_kb\":$freed}"
  else
    echo "{\"ok\":true,\"pkg\":\"$pkg\",\"freed_kb\":$freed}"
  fi
  exit 0
fi

# list: 扫描 /data/user/0/*/files/ano_tmp
echo '{"ok":true,"apps":['
first=1
for d in /data/user/0/*/files/ano_tmp; do
  [ -d "$d" ] || continue
  [ -L "$d" ] && continue
  p=${d#/data/user/0/}
  p=${p%%/files/ano_tmp}
  case "$p" in ""|*[!A-Za-z0-9._]*) continue;; esac
  sz=$(du -sk "$d" 2>/dev/null | awk '{print $1}')
  case "$sz" in ''|*[!0-9]*) sz=0;; esac
  cnt=$(find "$d" -type f 2>/dev/null | wc -l)
  case "$cnt" in ''|*[!0-9]*) cnt=0;; esac
  [ $first -eq 0 ] && echo ","
  first=0
  echo "{\"pkg\":\"$p\",\"size_kb\":$sz,\"files\":$cnt}"
done
echo ']}'
