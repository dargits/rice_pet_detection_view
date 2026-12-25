import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { useConfig } from '../../context/ConfigContext';
import {
  Server,
  Sliders,
  Film,
  CheckCircle2,
  XCircle,
  Loader2,
  HelpCircle,
  Eye,
  EyeOff,
  Sparkles,
  Languages,
  Terminal,
  Copy,
  Check,
  BookOpen,
  History,
  Share2,
  Radio,
  RotateCw,
  Send,
} from 'lucide-react';
import { normalizeUrl, fetchHealth } from '../../lib/api';
import {
  getRecentBackendUrls,
  removeRecentBackendUrl,
  generateShareableUrl,
  broadcastBackendUrl,
  RecentBackendUrlItem,
  IS_SELF_HOSTED,
} from '../../config/backendConfig';
import { PestLanguageOption } from '../../types';

export const ConnectionModal: React.FC = () => {
  const {
    config,
    updateConfig,
    isSettingsOpen,
    closeSettings,
    addToast,
    checkHealth,
    runAutoDiscover,
    isAutoDiscovering,
  } = useConfig();

  const [activeTab, setActiveTab] = useState<'settings' | 'guide'>('settings');

  const [apiUrl, setApiUrl] = useState(config.apiUrl);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [defaultConf, setDefaultConf] = useState(config.defaultConf);
  const [videoSkip, setVideoSkip] = useState(config.videoSkip);
  const [mockMode, setMockMode] = useState(config.mockMode);
  const [pestLanguage, setPestLanguageState] = useState<PestLanguageOption>(config.pestLanguage || 'vi');

  const [recentUrls, setRecentUrls] = useState<RecentBackendUrlItem[]>(getRecentBackendUrls);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    device?: string;
  } | null>(null);

  // Sync state when config changes or modal opens
  useEffect(() => {
    if (isSettingsOpen) {
      setApiUrl(config.apiUrl);
      setApiKey(config.apiKey);
      setDefaultConf(config.defaultConf);
      setVideoSkip(config.videoSkip);
      setMockMode(config.mockMode);
      setPestLanguageState(config.pestLanguage || 'vi');
      setRecentUrls(getRecentBackendUrls());
      setTestResult(null);
    }
  }, [isSettingsOpen, config]);

  const handleTestConnection = async () => {
    const cleanUrl = normalizeUrl(apiUrl);
    if (!cleanUrl && !mockMode) {
      setTestResult({
        success: false,
        message: 'Vui lòng nhập Backend URL trước khi kiểm tra!',
      });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      const tempConfig = {
        apiUrl: cleanUrl,
        apiKey: apiKey.trim(),
        defaultConf,
        videoSkip,
        mockMode,
        pestLanguage,
      };

      const res = await fetchHealth(tempConfig);
      setTestResult({
        success: true,
        message: `Kết nối thành công! Trạng thái: ${res.status}`,
        device: res.device,
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Không thể kết nối tới server.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleScanOnline = async () => {
    setTestResult(null);
    const res = await runAutoDiscover();
    if (res.found && res.url) {
      setApiUrl(res.url);
      setRecentUrls(getRecentBackendUrls());
      setTestResult({
        success: true,
        message: `Đã tìm thấy máy chủ ONLINE: ${res.url}`,
        device: res.device,
      });
    } else {
      setTestResult({
        success: false,
        message: 'Không tìm thấy server nào Online trong danh sách Cloud Sync và file cấu hình. Vui lòng bật Google Colab.',
      });
    }
  };

  const handleBroadcast = async () => {
    const clean = normalizeUrl(apiUrl);
    if (!clean) return;

    setIsBroadcasting(true);
    const ok = await broadcastBackendUrl(clean);
    setIsBroadcasting(false);

    if (ok) {
      addToast('success', 'Đã phát sóng link cho cả nhóm!', 'Mọi người dùng khác khi mở web sẽ tự động kết nối link này.');
    } else {
      addToast('error', 'Chưa thể phát sóng link', 'Vui lòng kiểm tra lại kết nối mạng.');
    }
  };

  const handleSave = () => {
    const cleaned = normalizeUrl(apiUrl);
    updateConfig({
      apiUrl: cleaned,
      apiKey: apiKey.trim(),
      defaultConf: Number(defaultConf),
      videoSkip: Number(videoSkip),
      mockMode,
      pestLanguage,
    });

    if (cleaned && !mockMode) {
      broadcastBackendUrl(cleaned).catch(() => {});
    }

    addToast(
      'success',
      'Đã lưu cấu hình',
      IS_SELF_HOSTED ? undefined : 'Hệ thống đã lưu và tự động đồng bộ máy chủ cho toàn nhóm.'
    );
    checkHealth();
    closeSettings();
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    addToast('info', 'Đã sao chép lệnh', 'Dán lệnh này vào Google Colab để khởi chạy.');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const colabStepCode = `!pip install fastapi uvicorn ultralytics pyngrok pycloudflared python-multipart
# Khởi chạy server FastAPI & Cloudflared Tunnel`;

  return (
    <Modal
      isOpen={isSettingsOpen}
      onClose={closeSettings}
      maxWidth="lg"
      title={
        <div className="flex items-center gap-2">
          <Server className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold">{IS_SELF_HOSTED ? 'Cài đặt' : 'Cài đặt kết nối Backend & Đồng bộ nhóm'}</span>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Modal Tab Switcher */}
        {!IS_SELF_HOSTED && (
          <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Cài đặt thông số</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'guide'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Hướng dẫn Colab 1-Click</span>
            </button>
          </div>
        )}

        {activeTab === 'guide' ? (
          <div className="space-y-4 text-xs leading-relaxed animate-in fade-in">
            <div className="p-3.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200/60 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-blue-500" />
                Quy trình khởi chạy Google Colab Backend
              </p>
              <p className="text-[11px] text-blue-700 dark:text-blue-400">
                Backend FastAPI dùng Cloudflared Tunnel miễn phí để tạo URL bảo mật HTTPS. Mỗi lần khởi động lại Colab, notebook sẽ **tự động đồng bộ link lên Cloud** cho mọi người dùng cùng lúc!
              </p>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Bước 1: Chạy file backend.ipynb trên Google Colab
                  </span>
                  <button
                    onClick={() => handleCopyCode(colabStepCode, 'step1')}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-white dark:bg-slate-700 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                  >
                    {copiedCode === 'step1' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>Sao chép lệnh cài đặt</span>
                  </button>
                </div>
                <p className="text-slate-500 text-[11px]">
                  Mở file <code className="font-mono text-emerald-600 font-bold">backend/backend.ipynb</code> trong Colab, bật GPU T4 (Runtime &gt; Change runtime type &gt; T4 GPU), và chạy toàn bộ các cell (Ctrl+F9).
                </p>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Bước 2: Hệ thống tự động đồng bộ link
                </span>
                <p className="text-slate-500 text-[11px]">
                  Ngay khi Colab mở tunnel thành công, notebook sẽ tự động phát sóng link lên kênh Cloud Sync. Bất kỳ ai vào web chỉ cần bấm <strong>"Dò tìm Server Online"</strong> hoặc web sẽ tự động kết nối ngay lập tức!
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5 animate-in fade-in">
            {/* Multi-user Cloud Sync Banner */}
            {!IS_SELF_HOSTED && (
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
                    <span>Đồng bộ máy chủ đa người dùng (Cloud Sync & Config)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Khi 1 bạn chạy Colab hoặc lưu link mới, toàn bộ nhóm sẽ tự động nhận link đang ONLINE.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleScanOnline}
                  disabled={isAutoDiscovering || mockMode}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-semibold rounded-xl text-xs shadow-xs transition-all disabled:opacity-50 shrink-0"
                  title="Dò tìm và tự động kết nối máy chủ đang online trong Cloud Sync và backend-config.json"
                >
                  {isAutoDiscovering ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang dò tìm...</span>
                    </>
                  ) : (
                    <>
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Dò tìm Server Online</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Mock Mode Alert / Toggle */}
            <div className="p-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Chế độ trải nghiệm giả lập (Demo/Mock)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Bật chế độ này để dùng thử toàn bộ tính năng (ảnh, video, thống kê, loài) mà không cần {IS_SELF_HOSTED ? 'máy chủ' : 'bật Colab'}.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={mockMode}
                  onChange={(e) => setMockMode(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {/* Backend URL Input */}
            {!IS_SELF_HOSTED && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Địa chỉ Backend URL (FastAPI / Cloudflared)
                  </label>
                  <div className="flex items-center gap-2">
                    {apiUrl && !mockMode && (
                      <>
                        <button
                          type="button"
                          onClick={handleBroadcast}
                          disabled={isBroadcasting}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                          title="Phát sóng link này lên Cloud Sync để toàn bộ thành viên khác tự động nhận"
                        >
                          {isBroadcasting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          <span>Phát sóng cho nhóm</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const shareLink = generateShareableUrl(apiUrl);
                            navigator.clipboard.writeText(shareLink);
                            addToast('success', 'Đã sao chép link chia sẻ 1-Click!', 'Người khác bấm link này sẽ tự động kết nối backend mà không bị hỏi.');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                          title="Sao chép link web kèm sẵn URL backend này để gửi cho người khác"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Link 1-Click</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    placeholder="https://xxxx.trycloudflare.com"
                    disabled={mockMode}
                    className={`w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-colors ${
                      mockMode
                        ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-700'
                        : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                    }`}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Hệ thống tự động thêm <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">https://</code> nếu bạn quên. Mỗi lần Colab chạy lại, link sẽ tự động đồng bộ.
                </p>

                {/* Recently saved backend URLs */}
                {recentUrls.length > 0 && !mockMode && (
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <History className="w-3.5 h-3.5" />
                        URL đã lưu gần đây ({recentUrls.length}):
                      </span>
                      <span className="text-[10px] text-slate-400 italic">
                        Nhấp để chọn nhanh
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                      {recentUrls.map((item, idx) => (
                        <div
                          key={idx}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-mono transition-all border group ${
                            apiUrl === item.url
                              ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/40 shadow-xs'
                              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setApiUrl(item.url);
                              setTestResult(null);
                            }}
                            className="flex items-center gap-1 text-left truncate max-w-[220px] sm:max-w-[280px]"
                            title={`Bấm để điền URL này (${item.url})`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${apiUrl === item.url ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span className="truncate">{item.url}</span>
                            {item.label && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700/80 text-slate-600 dark:text-slate-400 shrink-0 font-sans">
                                {item.label}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = removeRecentBackendUrl(item.url);
                              setRecentUrls(next);
                            }}
                            className="opacity-40 group-hover:opacity-100 hover:text-rose-500 transition-opacity p-0.5 ml-0.5"
                            title="Xóa URL này khỏi lịch sử"
                          >
                            <XCircle className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* API Key Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Khóa bí mật API key (tùy chọn)
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Nhập API Key nếu server yêu cầu x-api-key"
                  disabled={mockMode}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  aria-label={showApiKey ? 'Ẩn API key' : 'Hiện API key'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1"
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Header <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">x-api-key</code> sẽ được gắn tự động vào mọi yêu cầu.
              </p>
            </div>

            {/* Parameters Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {/* Confidence Slider */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-emerald-500" />
                    Ngưỡng tin cậy (Conf)
                  </label>
                  <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    {defaultConf.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="0.9"
                  step="0.05"
                  value={defaultConf}
                  onChange={(e) => setDefaultConf(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0.10 (Nhạy)</span>
                  <span>0.40 (Chuẩn)</span>
                  <span>0.90 (Chính xác cao)</span>
                </div>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium pt-0.5">
                  ✓ Áp dụng đồng bộ cho toàn web: Nhận diện Ảnh, Video & Camera trực tiếp.
                </p>
              </div>

              {/* Video Skip Slider */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-emerald-500" />
                    Bỏ qua khung hình (Skip)
                  </label>
                  <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    {videoSkip} frames
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={videoSkip}
                  onChange={(e) => setVideoSkip(parseInt(e.target.value, 10))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>1 (Mỗi frame)</span>
                  <span>3 (Khuyến nghị)</span>
                  <span>10 (Nhanh)</span>
                </div>
              </div>
            </div>

            {/* Pest Language Option (Vietnamese vs English) */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Languages className="w-4 h-4 text-emerald-500" />
                Ngôn ngữ hiển thị tên sâu bệnh (Pest Names)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'vi', label: 'Tiếng Việt', desc: 'Rầy nâu, Sâu cuốn lá...' },
                  { id: 'en', label: 'Tiếng Anh', desc: 'Brown Planthopper...' },
                  { id: 'both', label: 'Song ngữ', desc: 'Tên Việt (Tên Anh)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPestLanguageState(opt.id as PestLanguageOption)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      pestLanguage === opt.id
                        ? 'bg-emerald-500/10 border-emerald-500 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-semibold text-xs">{opt.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5 truncate">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Test Connection Output Box */}
            {testResult && (
              <div
                className={`p-3.5 rounded-xl border text-sm flex items-start gap-2.5 animate-in fade-in ${
                  testResult.success
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300'
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold">{testResult.message}</p>
                  {testResult.device && (
                    <p className="text-xs opacity-90">Thiết bị xử lý: <strong>{testResult.device}</strong></p>
                  )}
                  {testResult.success && !mockMode && !IS_SELF_HOSTED && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleBroadcast}
                        disabled={isBroadcasting}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                      >
                        {isBroadcasting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Radio className="w-3 h-3" />}
                        <span>Đồng bộ link này cho cả nhóm ngay</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          {activeTab === 'settings' ? (
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Đang thử kết nối...
                </>
              ) : (
                'Kiểm tra kết nối'
              )}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={closeSettings}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 rounded-xl transition-colors"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-xl shadow-md shadow-emerald-600/20 transition-all"
            >
              {IS_SELF_HOSTED ? 'Lưu' : 'Lưu & Đồng bộ nhóm'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
