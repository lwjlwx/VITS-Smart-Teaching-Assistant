import React, { useEffect, useRef, useState } from 'react';
import { ReactMediaRecorder } from 'react-media-recorder';
import WaveSurfer from 'wavesurfer.js';

const AudioRecorder = () => {
    // 使用 state 来管理 wavesurfer 实例、音频 blob、播放状态、起始和结束时间
    const [wavesurfer, setWavesurfer] = useState(null);
    const [audioBlob, setAudioBlob] = useState(null);//用于接受reactmediarecorder回调的blob对象
    const [playing, setPlaying] = useState(false);
    const [startTime, setStartTime] = useState(0);
    const [endTime, setEndTime] = useState(10); // 默认播放10秒
    const audioRef = useRef(null);

    useEffect(() => {
        const ws = WaveSurfer.create({
            container: '#waveform',      // 指定波形图将要渲染的 HTML 元素的选择器
            waveColor: '#ddd',           // 设置波形的颜色
            progressColor: '#3b5998',    // 设置播放进度的颜色
            height: 100,                 // 设置波形图的高度（以像素为单位）
            responsive: true,            // 使波形图在窗口调整大小时自动适应
        });        
        setWavesurfer(ws);
        
        return () => ws.destroy();
    }, []);

    const handleStop = (blobUrl) => {
        setAudioBlob(blobUrl);
        wavesurfer.load(blobUrl);
    };

    const handlePlay = () => {
        if (wavesurfer) {
            wavesurfer.play(startTime, endTime);
            setPlaying(true);
        }
    };

    const handlePause = () => {
        if (wavesurfer) {
            wavesurfer.pause();
            setPlaying(false);
        }
    };

    const handleSave = () => {
        if (audioBlob) {
            const link = document.createElement('a');
            link.href = audioBlob;
            link.download = 'recording.webm';
            link.click();
        }
    };

    return (
        <div>
            <h1>音频录制器</h1>
            <div id="waveform"></div>
            <ReactMediaRecorder
                audio
                onStop={handleStop}
                render={({ startRecording, stopRecording }) => (
                    <div>
                        <button onClick={startRecording}>开始录音</button>
                        <button onClick={stopRecording}>停止录音</button>
                        <button onClick={handleSave}>保存音频</button>
                    </div>
                )}
            />
            <div>
                <h2>播放音频</h2>
                <button onClick={handlePlay} disabled={!audioBlob || playing}>播放</button>
                <button onClick={handlePause} disabled={!audioBlob || !playing}>暂停</button>
                <div>
                    <label>
                        起始时间:
                        <input
                            type="number"
                            value={startTime}
                            onChange={(e) => setStartTime(Number(e.target.value))}
                            min={0}
                        />
                    </label>
                    <label>
                        结束时间:
                        <input
                            type="number"
                            value={endTime}
                            onChange={(e) => setEndTime(Number(e.target.value))}
                            min={startTime}
                        />
                    </label>
                </div>
            </div>
        </div>
    );
};

export default AudioRecorder;
