#!/usr/bin/env bash
set -euo pipefail

WORK="/tmp/promo_v2"
SCENES="$WORK/scenes"
AUDIO="$WORK/audio"
SPR="$WORK/sprites"
CLIPS="$WORK/clips"
mkdir -p "$CLIPS"

OUT_MP4="/app/applet/public/fadi-king-store-promo.mp4"

NAMES=(
  "01_home_full"
  "02_hero_click"
  "03_vip_tray"
  "04_cards_click"
  "05_detail_click"
  "06_drawer_click"
  "07_wallet_step1"
  "08_wallet_step2"
  "09_wallet_step3"
  "10_wallet_approved"
  "11_chat_click"
  "12_account_click"
  "13_outro_click"
)

XFADE=0.42
FPS=30

declare -a CLIP_DURS
declare -a STARTS

CUR=0
for i in "${!NAMES[@]}"; do
  name="${NAMES[$i]}"
  d=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$AUDIO/${name}.wav")
  pad="0.65"
  [ "$i" -eq 12 ] && pad="1.25"
  cdur=$(python3 -c "print(f'{float($d)+float($pad):.3f}')")
  CLIP_DURS[$i]="$cdur"
  STARTS[$i]=$(python3 -c "print(f'{float($CUR):.3f}')")
  if [ "$i" -lt 12 ]; then
    CUR=$(python3 -c "print(f'{float($CUR)+float($cdur)-float($XFADE):.3f}')")
  else
    TOTAL=$(python3 -c "print(f'{float($CUR)+float($cdur):.3f}')")
  fi
done
echo "TOTAL DURATION: ${TOTAL}s"

render_2tap() {
  local idx="$1" dur="$2" bg="$3"
  local tip1="$4" x1="$5" y1="$6" tx1="$7" ty1="$8" t1s="$9" t1e="${10}"
  local tip2="${11}" x2="${12}" y2="${13}" tx2="${14}" ty2="${15}" t2s="${16}" t2e="${17}"
  local out="$CLIPS/clip_${idx}.mp4"
  echo "  clip_${idx} (2-tap, ${dur}s)..."

  local mx="if(lt(t\,${t1e})\,${x1}\,if(gt(t\,${t2s})\,${x2}\,${x1}+(${x2}-${x1})*(t-${t1e})/(${t2s}-${t1e})))"
  local my="if(lt(t\,${t1e})\,${y1}\,if(gt(t\,${t2s})\,${y2}\,${y1}+(${y2}-${y1})*(t-${t1e})/(${t2s}-${t1e})))"

  ffmpeg -y -v error \
    -loop 1 -t "$dur" -i "$bg" \
    -loop 1 -t "$dur" -i "$SPR/tap_ring.png" \
    -loop 1 -t "$dur" -i "$SPR/cursor.png" \
    -loop 1 -t "$dur" -i "$tip1" \
    -loop 1 -t "$dur" -i "$tip2" \
    -filter_complex "\
      [0:v]fps=${FPS},format=rgba[bg]; \
      [1:v]fps=${FPS},scale=w='if(lt(mod(t\,0.9)\,0.45)\,130+95*mod(t\,0.9)\,225-95*(mod(t\,0.9)-0.45))':h=-1:eval=frame,split=2[r1][r2]; \
      [bg][r1]overlay=x='${x1}-w/2':y='${y1}-h/2':enable='between(t,${t1s},${t1e})'[v1]; \
      [v1][r2]overlay=x='${x2}-w/2':y='${y2}-h/2':enable='between(t,${t2s},${t2e})'[v2]; \
      [v2][3:v]overlay=x=${tx1}:y=${ty1}:enable='between(t,${t1s},${t1e})'[v3]; \
      [v3][4:v]overlay=x=${tx2}:y=${ty2}:enable='between(t,${t2s},${t2e})'[v4]; \
      [v4][2:v]overlay=x='${mx}-14':y='${my}-10':enable='between(t,0.6,${dur})',format=yuv420p[vout]" \
    -map "[vout]" -t "$dur" -r "$FPS" -c:v libx264 -preset veryfast -crf 21 -an "$out"
}

render_1tap() {
  local idx="$1" dur="$2" bg="$3"
  local tip1="$4" x1="$5" y1="$6" tx1="$7" ty1="$8" t1s="$9" t1e="${10}"
  local out="$CLIPS/clip_${idx}.mp4"
  echo "  clip_${idx} (1-tap, ${dur}s)..."
  ffmpeg -y -v error \
    -loop 1 -t "$dur" -i "$bg" \
    -loop 1 -t "$dur" -i "$SPR/tap_ring.png" \
    -loop 1 -t "$dur" -i "$SPR/cursor.png" \
    -loop 1 -t "$dur" -i "$tip1" \
    -filter_complex "\
      [0:v]fps=${FPS},format=rgba[bg]; \
      [1:v]fps=${FPS},scale=w='if(lt(mod(t\,0.95)\,0.48)\,130+95*mod(t\,0.95)\,225-95*(mod(t\,0.95)-0.48))':h=-1:eval=frame[r1]; \
      [bg][r1]overlay=x='${x1}-w/2':y='${y1}-h/2':enable='between(t,${t1s},${t1e})'[v1]; \
      [v1][3:v]overlay=x=${tx1}:y=${ty1}:enable='between(t,${t1s},${t1e})'[v2]; \
      [v2][2:v]overlay=x='${x1}-14':y='${y1}-10':enable='between(t,${t1s},${t1e})',format=yuv420p[vout]" \
    -map "[vout]" -t "$dur" -r "$FPS" -c:v libx264 -preset veryfast -crf 21 -an "$out"
}

render_4tap() {
  local idx="$1" dur="$2" bg="$3"
  local out="$CLIPS/clip_${idx}.mp4"
  local tstep=$(python3 -c "print(f'{(float($dur)-2.2)/4:.2f}')")
  local a0=1.2
  local a1=$(python3 -c "print(f'{$a0+$tstep:.2f}')")
  local a2=$(python3 -c "print(f'{$a0+2*$tstep:.2f}')")
  local a3=$(python3 -c "print(f'{$a0+3*$tstep:.2f}')")
  local a4=$(python3 -c "print(f'{float($dur)-0.4:.2f}')")
  echo "  clip_${idx} (4-tap, ${dur}s)..."

  ffmpeg -y -v error \
    -loop 1 -t "$dur" -i "$bg" \
    -loop 1 -t "$dur" -i "$SPR/tap_ring.png" \
    -loop 1 -t "$dur" -i "$SPR/cursor.png" \
    -loop 1 -t "$dur" -i "$SPR/tip_t1.png" \
    -loop 1 -t "$dur" -i "$SPR/tip_t2.png" \
    -loop 1 -t "$dur" -i "$SPR/tip_t3.png" \
    -loop 1 -t "$dur" -i "$SPR/tip_t4.png" \
    -filter_complex "\
      [0:v]fps=${FPS},format=rgba[bg]; \
      [1:v]fps=${FPS},scale=w='if(lt(mod(t\,0.85)\,0.42)\,125+80*mod(t\,0.85)\,205-80*(mod(t\,0.85)-0.42))':h=-1:eval=frame,split=4[r1][r2][r3][r4]; \
      [bg][r1]overlay=x='155-w/2':y='825-h/2':enable='between(t,${a0},${a1})'[v1]; \
      [v1][r2]overlay=x='410-w/2':y='825-h/2':enable='between(t,${a1},${a2})'[v2]; \
      [v2][r3]overlay=x='665-w/2':y='825-h/2':enable='between(t,${a2},${a3})'[v3]; \
      [v3][r4]overlay=x='920-w/2':y='825-h/2':enable='between(t,${a3},${a4})'[v4]; \
      [v4][3:v]overlay=x=315:y=505:enable='between(t,${a0},${a1})'[v5]; \
      [v5][4:v]overlay=x=310:y=505:enable='between(t,${a1},${a2})'[v6]; \
      [v6][5:v]overlay=x=305:y=505:enable='between(t,${a2},${a3})'[v7]; \
      [v7][6:v]overlay=x=320:y=505:enable='between(t,${a3},${a4})'[v8]; \
      [v8][2:v]overlay=x='if(lt(t,${a1}),141,if(lt(t,${a2}),396,if(lt(t,${a3}),651,906)))':y=815:enable='between(t,${a0},${a4})',format=yuv420p[vout]" \
    -map "[vout]" -t "$dur" -r "$FPS" -c:v libx264 -preset veryfast -crf 21 -an "$out"
}

echo "Rendering animated tap clips..."
render_2tap 01 "${CLIP_DURS[0]}" "$SCENES/scene_01.png" "$SPR/tip_menu.png" 95 112 180 185 8.5 13.5 "$SPR/tip_bell.png" 875 112 520 185 14.2 19.0
render_1tap 02 "${CLIP_DURS[1]}" "$SCENES/scene_02.png" "$SPR/tip_access.png" 665 860 310 960 4.5 13.6
render_4tap 03 "${CLIP_DURS[2]}" "$SCENES/scene_03.png"
render_1tap 04 "${CLIP_DURS[3]}" "$SCENES/scene_04.png" "$SPR/tip_buy.png" 540 1120 310 1185 4.2 11.2
render_2tap 05 "${CLIP_DURS[4]}" "$SCENES/scene_05.png" "$SPR/tip_hd.png" 540 760 320 620 3.5 8.5 "$SPR/tip_guide.png" 540 1320 310 1180 9.4 14.1
render_2tap 06 "${CLIP_DURS[5]}" "$SCENES/scene_06.png" "$SPR/tip_addfund.png" 435 350 490 420 4.5 11.2 "$SPR/tip_apk.png" 540 1265 320 1140 12.2 18.8
render_2tap 07 "${CLIP_DURS[6]}" "$SCENES/scene_07.png" "$SPR/tip_amt.png" 340 740 460 600 7.5 13.2 "$SPR/tip_method.png" 420 1145 480 1010 14.2 19.0
render_2tap 08 "${CLIP_DURS[7]}" "$SCENES/scene_08.png" "$SPR/tip_tid.png" 380 450 490 310 4.0 10.2 "$SPR/tip_sender.png" 380 1060 460 925 11.2 17.6
render_2tap 09 "${CLIP_DURS[8]}" "$SCENES/scene_09.png" "$SPR/tip_upload.png" 540 470 305 320 1.8 8.5 "$SPR/tip_submit.png" 540 1055 325 900 9.5 15.6
render_1tap 10 "${CLIP_DURS[9]}" "$SCENES/scene_10.png" "$SPR/tip_ok.png" 510 340 320 195 1.8 18.0
render_2tap 11 "${CLIP_DURS[10]}" "$SCENES/scene_11.png" "$SPR/tip_chat.png" 355 1370 280 1225 3.5 8.2 "$SPR/tip_chat.png" 910 1370 500 1225 9.0 13.2
render_2tap 12 "${CLIP_DURS[11]}" "$SCENES/scene_12.png" "$SPR/tip_acc_plus.png" 585 560 490 420 2.8 8.2 "$SPR/tip_acc_buy.png" 540 1055 310 920 9.2 13.7
render_1tap 13 "${CLIP_DURS[12]}" "$SCENES/scene_13.png" "$SPR/tip_cta.png" 540 1252 325 1105 4.0 15.6

echo "Mastering Urdu voiceover..."
VO_INPUTS=()
VO_FILTERS=()
VO_MIX=""
for i in "${!NAMES[@]}"; do
  name="${NAMES[$i]}"
  VO_INPUTS+=(-i "$AUDIO/${name}.wav")
  delay_ms=$(python3 -c "print(int(round((float(${STARTS[$i]})+0.15)*1000)))")
  VO_FILTERS+=("[${i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${delay_ms}|${delay_ms}[a${i}]")
  VO_MIX+="[a${i}]"
done

FILTER_VO="$(IFS=';'; echo "${VO_FILTERS[*]}");${VO_MIX}amix=inputs=13:normalize=0:dropout_transition=0,volume=1.0,apad=whole_dur=${TOTAL},loudnorm=I=-14:TP=-1.5:LRA=9[vo]"
ffmpeg -y -v error "${VO_INPUTS[@]}" -filter_complex "$FILTER_VO" -map "[vo]" -t "$TOTAL" -ar 44100 -ac 2 "$WORK/vo_master.wav"

FADE_OUT_ST=$(python3 -c "print(f'{max(0.0, float($TOTAL)-3.2):.3f}')")
ffmpeg -y -v error \
  -f lavfi -i "aevalsrc=0.18*sin(2*PI*130.81*t)+0.14*sin(2*PI*196.00*t)+0.10*sin(2*PI*246.94*t)+0.08*sin(2*PI*293.66*t):s=44100:d=${TOTAL}" \
  -af "lowpass=f=600,tremolo=f=0.11:d=0.35,aecho=0.8:0.85:180|360:0.24|0.16,volume=0.048,afade=t=in:st=0:d=1.8,afade=t=out:st=${FADE_OUT_ST}:d=3.0,pan=stereo|c0=c0|c1=c0" \
  -t "$TOTAL" -ar 44100 -ac 2 "$WORK/ambient_pad.wav"

ffmpeg -y -v error -i "$WORK/vo_master.wav" -i "$WORK/ambient_pad.wav" \
  -filter_complex "[0:a]volume=1.0[v];[1:a]volume=0.85[b];[v][b]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[out]" \
  -map "[out]" -t "$TOTAL" -ar 44100 -ac 2 "$WORK/final_audio.wav"

echo "Stitching final 1080x1920 MP4..."
VIN=()
for i in $(seq -w 1 13); do
  VIN+=(-i "$CLIPS/clip_${i}.mp4")
done

TRANSITIONS=(
  "fade" "smoothleft" "fade" "smoothright" "fade" "smoothleft"
  "fade" "smoothleft" "fade" "smoothright" "fade" "fade"
)
XF_CHAIN=""
PREV="0:v"
for i in $(seq 1 12); do
  off="${STARTS[$i]}"
  tr="${TRANSITIONS[$((i-1))]}"
  lbl="v${i}"
  if [ "$i" -eq 12 ]; then
    XF_CHAIN+="[${PREV}][${i}:v]xfade=transition=${tr}:duration=${XFADE}:offset=${off},fade=t=in:st=0:d=0.5,fade=t=out:st=$(python3 -c "print(f'{float($TOTAL)-0.9:.3f}')"):d=0.9,format=yuv420p[vout]"
  else
    XF_CHAIN+="[${PREV}][${i}:v]xfade=transition=${tr}:duration=${XFADE}:offset=${off}[${lbl}];"
    PREV="$lbl"
  fi
done

ffmpeg -y -v error "${VIN[@]}" -i "$WORK/final_audio.wav" \
  -filter_complex "$XF_CHAIN" \
  -map "[vout]" -map "13:a" \
  -t "$TOTAL" \
  -c:v libx264 -preset veryfast -crf 23 -maxrate 3.2M -bufsize 6M -pix_fmt yuv420p \
  -c:a aac -b:a 128k -ar 44100 -ac 2 \
  -movflags +faststart \
  "$OUT_MP4"

echo "DONE V2!"
ls -lh "$OUT_MP4"
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,sample_rate,channels -of default=noprint_wrappers=1 "$OUT_MP4"
