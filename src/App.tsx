import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Camera,
  Play,
  Square,
  Upload,
  Video,
  Image,
  Activity,
  AlertTriangle,
  Coffee,
  Settings,
  Zap,
  Shield,
  X,
  Download,
  SearchPlus,
  SearchMinus,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

// URL backend Anda. Sesuaikan jika perlu.
const BACKEND_URL = "http://localhost:8000";

// Komponen Modal yang telah diperbarui
const Modal = ({ isOpen, onClose, imageUrl, imageType }) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const imageRef = useRef(null);

  // Reset zoom and pan when modal opens
  useEffect(() => {
    if (isOpen) {
      setZoomLevel(1);
      setPanPosition({ x: 0, y: 0 });
    }
  }, [isOpen]);

  const handleDownload = () => {
    if (imageUrl) {
      const link = document.createElement("a");
      link.href = imageUrl;
      const filename = `detected_result_${new Date().getTime()}.${
        imageType === "image" ? "png" : "mp4"
      }`;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleZoom = (direction) => {
    setZoomLevel((prev) => {
      const newZoom =
        direction === "in"
          ? Math.min(prev + 0.25, 4)
          : Math.max(prev - 0.25, 1);
      // Reset pan position if zooming out to default
      if (newZoom === 1) {
        setPanPosition({ x: 0, y: 0 });
      }
      return newZoom;
    });
  };

  const handleMouseDown = (e) => {
    if (zoomLevel > 1) {
      setIsDragging(true);
      e.preventDefault();
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPanPosition((prev) => ({
        x: prev.x + e.movementX / zoomLevel,
        y: prev.y + e.movementY / zoomLevel,
      }));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    handleZoom(e.deltaY < 0 ? "in" : "out");
  };

  if (!isOpen) return null;

  return (
    // Backdrop
    <div
      className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4"
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}>
      {/* Modal container */}
      <div className="bg-white rounded-xl shadow-2xl overflow-hidden max-w-5xl w-full relative">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-white hover:text-gray-300 z-10 bg-gray-800 rounded-full p-2 transition-transform transform hover:rotate-90">
          <X size={24} />
        </button>

        <div className="p-6 flex flex-col items-center">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">
            Hasil Deteksi
          </h3>
          <div
            className="relative w-full rounded-xl overflow-hidden bg-gray-800"
            onMouseDown={imageType === "image" ? handleMouseDown : null}
            onMouseMove={imageType === "image" ? handleMouseMove : null}
            onWheel={imageType === "image" ? handleWheel : null}>
            {imageType === "image" ? (
              <img
                ref={imageRef}
                src={imageUrl}
                alt="Detected Result"
                className="w-full h-auto object-contain transition-transform duration-100 ease-in-out cursor-grab"
                style={{
                  transform: `scale(${zoomLevel}) translate(${panPosition.x}px, ${panPosition.y}px)`,
                  transformOrigin: "center center",
                }}
              />
            ) : (
              <video
                src={imageUrl}
                controls
                className="w-full h-full object-contain"
              />
            )}
          </div>
          <div className="flex justify-center items-center space-x-4 mt-6">
            <button
              onClick={handleDownload}
              className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors">
              <Download size={20} />
              <span>Unduh Hasil</span>
            </button>
            {imageType === "image" && (
              <>
                <button
                  onClick={() => handleZoom("in")}
                  className="flex items-center space-x-2 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg transition-colors">
                  <ZoomIn size={20} />
                  <span>Zoom In</span>
                </button>
                <button
                  onClick={() => handleZoom("out")}
                  className="flex items-center space-x-2 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg transition-colors">
                  <ZoomOut size={20} />
                  <span>Zoom Out</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  const streamImgRef = useRef(null);
  const wsRef = useRef(null); // Ref untuk koneksi WebSocket
  const [isCamera, setIsCamera] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const [uploadResultUrl, setUploadResultUrl] = useState(null);
  const [localImageUrl, setLocalImageUrl] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  // State untuk mengontrol modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [uploadResultType, setUploadResultType] = useState(null);

  const startCamera = useCallback(() => {
    setError(null);
    setStatus("connecting");
    setIsCamera(true);
    setUploadResultUrl(null);
    setLocalImageUrl(null);

    // Pastikan koneksi sebelumnya ditutup
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.close();
    }

    try {
      // Menggunakan protokol ws (WebSocket)
      const ws = new WebSocket(`ws://localhost:8000/ws/stream/realtime`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("Koneksi WebSocket berhasil dibuka.");
        setStatus("active");
        setIsAnalyzing(true);
      };

      ws.onmessage = (event) => {
        // Hapus URL yang lama untuk menghindari kebocoran memori
        if (streamImgRef.current.src) {
          URL.revokeObjectURL(streamImgRef.current.src);
        }
        // Buat URL baru dari data blob yang diterima
        const imageUrl = URL.createObjectURL(event.data);
        streamImgRef.current.src = imageUrl;
      };

      ws.onclose = () => {
        console.log("Koneksi WebSocket ditutup.");
        if (isCamera) {
          setStatus("idle");
          setIsCamera(false);
          setIsAnalyzing(false);
          streamImgRef.current.src = ""; // Bersihkan gambar
        }
      };

      ws.onerror = (err) => {
        console.error("Kesalahan WebSocket:", err);
        setError(
          "Gagal terhubung ke server streaming. Pastikan backend berjalan."
        );
        setStatus("error");
        setIsCamera(false);
        setIsAnalyzing(false);
        streamImgRef.current.src = ""; // Bersihkan gambar
      };
    } catch (err) {
      setError(
        "Gagal terhubung ke server streaming. Pastikan backend berjalan."
      );
      setStatus("error");
      setIsCamera(false);
      setIsAnalyzing(false);
    }
  }, [isCamera]);

  const stopCamera = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsCamera(false);
    setIsAnalyzing(false);
    setStatus("idle");
    setUploadResultUrl(null);
    setLocalImageUrl(null);
    if (streamImgRef.current && streamImgRef.current.src) {
      URL.revokeObjectURL(streamImgRef.current.src);
      streamImgRef.current.src = "";
    }
  }, []);

  const handleFileUpload = async (event, type) => {
    const file = event.target.files[0];
    if (!file) return;

    setError(null);
    setUploadResultUrl(null);
    setLocalImageUrl(null);
    setUploadProgress(0);
    setStatus("uploading");
    setIsModalOpen(false); // Pastikan modal tertutup saat proses baru dimulai
    stopCamera(); // Hentikan kamera jika sedang aktif

    // Langsung buat URL sementara untuk file lokal dan tampilkan
    setLocalImageUrl(URL.createObjectURL(file));

    const formData = new FormData();
    formData.append("file", file);

    const endpoint = type === "image" ? "/detect/image" : "/detect/video";

    // Tambahkan logging untuk memeriksa isi FormData
    console.log(
      "Mengirim file ke backend:",
      file.name,
      "dengan ukuran",
      file.size,
      "bytes."
    );

    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${BACKEND_URL}${endpoint}`, true);
      xhr.responseType = "blob";

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status === 200) {
          console.log("Respons dari backend berhasil diterima.");
          const blob = new Blob([xhr.response], {
            type: xhr.getResponseHeader("Content-Type"),
          });
          const url = URL.createObjectURL(blob);
          setUploadResultUrl(url);
          setUploadResultType(type);
          setLocalImageUrl(null);
          setStatus("idle");
          setUploadProgress(100);
          setIsModalOpen(true); // Buka modal saat hasil siap
        } else {
          // Log respons error untuk debugging
          const reader = new FileReader();
          reader.onload = function () {
            try {
              const errorData = JSON.parse(reader.result);
              console.error(
                "Gagal memproses. Respons error dari backend:",
                errorData
              );
              setError(
                `Gagal memproses ${type}. Kode status: ${xhr.status}. Detail: ${errorData.detail[0].msg}`
              );
            } catch (e) {
              console.error(
                "Gagal memproses. Respons bukan JSON:",
                reader.result
              );
              setError(`Gagal memproses ${type}. Kode status: ${xhr.status}.`);
            }
          };
          reader.readAsText(xhr.response);

          setStatus("error");
          setLocalImageUrl(null);
        }
      };

      xhr.onerror = () => {
        console.error("Kesalahan jaringan: Gagal terhubung ke server.");
        setError(`Gagal terhubung ke server.`);
        setStatus("error");
        setLocalImageUrl(null);
      };

      xhr.send(formData);
    } catch (err) {
      console.error("Terjadi kesalahan saat mengunggah:", err.message);
      setError(`Terjadi kesalahan saat mengunggah: ${err.message}`);
      setStatus("error");
      setLocalImageUrl(null);
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const getStatusInfo = () => {
    switch (status) {
      case "active":
        return { color: "bg-green-500", text: "Sistem Aktif", icon: Activity };
      case "connecting":
        return { color: "bg-yellow-500", text: "Menghubungkan...", icon: Zap };
      case "uploading":
        return {
          color: "bg-blue-500",
          text: "Mengunggah & Memproses",
          icon: Upload,
        };
      case "error":
        return {
          color: "bg-red-500",
          text: "Error Sistem",
          icon: AlertTriangle,
        };
      default:
        return { color: "bg-gray-400", text: "Standby", icon: Shield };
    }
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;

  return (
    <div className="min-h-screen bg-gray-50 font-sans antialiased">
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center">
              <Coffee className="w-10 h-10 text-amber-600 mr-4" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Sistem Deteksi Cacat Fisik dan Kontaminan pada Biji Kopi
                </h1>
                <p className="text-sm text-gray-600 mt-1">
                  Di buat sebagai tugas akhir perkuliahan
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-3">
                <StatusIcon className="w-5 h-5 text-gray-600" />
                <div className="flex items-center space-x-2">
                  <div
                    className={`w-3 h-3 rounded-full ${statusInfo.color}`}></div>
                  <span className="text-sm font-medium text-gray-700">
                    {statusInfo.text}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      Area Analisis
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Live feed atau hasil deteksi
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="relative bg-gray-900 rounded-xl overflow-hidden">
                  <div className="aspect-video relative">
                    {/* Placeholder saat tidak ada media yang aktif */}
                    {!isCamera && !uploadResultUrl && !localImageUrl && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                        <div className="text-center">
                          <Coffee className="w-20 h-20 text-amber-400 mx-auto mb-6" />
                          <p className="text-gray-300 text-xl font-medium">
                            Kamera atau File Belum Dipilih
                          </p>
                          <p className="text-gray-400 text-sm mt-3">
                            Pilih opsi di panel kontrol untuk memulai analisis.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Tampilkan stream kamera */}
                    <img
                      ref={streamImgRef}
                      className={`w-full h-full object-cover ${
                        isCamera && !uploadResultUrl ? "" : "hidden"
                      }`}
                      alt="Live stream video"
                    />

                    {/* Tampilkan gambar yang baru diunggah saat menunggu respons dari server */}
                    {localImageUrl && (
                      <div className="absolute inset-0">
                        <img
                          src={localImageUrl}
                          alt="Uploaded Image"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>
                {status === "uploading" && (
                  <div className="mt-4 w-full bg-gray-200 rounded-full h-2.5">
                    <div
                      className="bg-blue-600 h-2.5 rounded-full"
                      style={{ width: `${uploadProgress}%` }}></div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-1 space-y-6">
            {/* System Controls */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200">
              <div className="px-6 py-5 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Pilihan Sumber
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <button
                  onClick={isCamera ? stopCamera : startCamera}
                  className={`w-full flex items-center justify-center space-x-3 px-4 py-3 rounded-lg font-medium transition-all duration-200 ${
                    isCamera
                      ? "bg-red-600 hover:bg-red-700 text-white shadow-lg"
                      : "bg-blue-600 hover:bg-blue-700 text-white shadow-lg"
                  }`}>
                  <Camera className="w-5 h-5" />
                  <span>
                    {isCamera ? "Hentikan Kamera" : "Mulai Live Kamera"}
                  </span>
                </button>

                <div className="relative">
                  <input
                    type="file"
                    id="image-upload"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, "image")}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <label
                    htmlFor="image-upload"
                    className="w-full flex items-center justify-center space-x-3 px-4 py-3 rounded-lg font-medium text-gray-800 bg-gray-200 hover:bg-gray-300 transition-all duration-200 cursor-pointer">
                    <Image className="w-5 h-5" />
                    <span>Unggah Gambar</span>
                  </label>
                </div>

                <div className="relative">
                  <input
                    type="file"
                    id="video-upload"
                    accept="video/*"
                    onChange={(e) => handleFileUpload(e, "video")}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <label
                    htmlFor="video-upload"
                    className="w-full flex items-center justify-center space-x-3 px-4 py-3 rounded-lg font-medium text-gray-800 bg-gray-200 hover:bg-gray-300 transition-all duration-200 cursor-pointer">
                    <Video className="w-5 h-5" />
                    <span>Unggah Video</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Status & Info */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200">
              <div className="px-6 py-5 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Status Sistem
                </h3>
              </div>
              <div className="p-6">
                <div className="flex items-center space-x-3">
                  <div
                    className={`w-3 h-3 rounded-full ${statusInfo.color}`}></div>
                  <span className="text-sm font-medium text-gray-700">
                    {statusInfo.text}
                  </span>
                </div>
                {status === "uploading" && (
                  <p className="mt-2 text-sm text-gray-500">
                    Ini mungkin memakan waktu, harap tunggu...
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-8 bg-red-50 border border-red-200 rounded-xl p-6">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-6 h-6 text-red-600" />
              <div>
                <h4 className="font-semibold text-red-900">Error Sistem</h4>
                <p className="text-red-800 mt-1">{error}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Panggil komponen modal di luar tata letak utama */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        imageUrl={uploadResultUrl}
        imageType={uploadResultType}
      />
    </div>
  );
}

export default App;
