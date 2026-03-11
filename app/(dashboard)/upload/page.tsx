"use client"

import { useState, useEffect } from "react"

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [documentId, setDocumentId] = useState<string | null>(null)
  const [pipelineStage, setPipelineStage] = useState<string>("IDLE")

  const API_URL =
    process.env.NEXT_PUBLIC_UPLOAD_API_URL ||
    "http://localhost:8001/api/v1/documents/upload"

  const handleUpload = async () => {
    if (!file) {
      setStatus("Please select a file first.")
      return
    }

    const formData = new FormData()
    formData.append("file", file)

    setLoading(true)
    setStatus("Uploading document to processing pipeline...")

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        body: formData,
        mode: "cors",
        credentials: "omit",
      })

      // If backend accepted the upload
      if (res.status === 202 || res.ok) {
        let data: any = null

        try {
          data = await res.json()
        } catch {
          // backend may not return JSON
        }

        if (data?.document_id) {
          setDocumentId(data.document_id)
          setPipelineStage("UPLOADED")
          setStatus(
            `Document uploaded successfully. Processing started. Document ID: ${data.document_id}`
          )
        } else {
          setStatus(
            "Upload accepted. OCR and compliance analysis are now running in the pipeline."
          )
        }
      } else {
        throw new Error(`Upload failed with status ${res.status}`)
      }
    } catch (err) {
      console.error("UPLOAD NETWORK ERROR:", err)

      setStatus(
        "Upload request could not reach the backend. Check if upload-service is running on port 8001."
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!documentId) return

    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `http://127.0.0.1:8003/decisions?document_id=${documentId}`
        )

        if (!res.ok) return

        const data = await res.json()

        if (data?.data?.length) {
          const doc = data.data[0]

          if (doc.status === "COMPLIANT" || doc.status === "NON_COMPLIANT") {
            setPipelineStage("COMPLETED")
            setStatus(
              `Compliance analysis completed. Risk Level: ${doc.risk_level}`
            )
            clearInterval(interval)
          } else {
            setPipelineStage("ANALYZING")
          }
        } else {
          setPipelineStage("OCR_RUNNING")
        }
      } catch {
        // silent retry
      }
    }, 3000)

    return () => clearInterval(interval)
  }, [documentId])

  return (
    <div className="max-w-2xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">AI Compliance Document Upload</h1>
        <p className="text-muted-foreground mt-2">
          Upload documents to automatically run OCR extraction, compliance
          analysis, and risk evaluation through the AI pipeline.
        </p>
      </div>

      {/* Upload Card */}
      <div className="border rounded-xl p-6 space-y-4 bg-background shadow-sm">
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Select Document
          </label>

          <input
            type="file"
            className="border rounded-md p-2 w-full"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />

          <p className="text-xs text-muted-foreground">
            Supported: PDF, JPG, PNG. The system will automatically extract
            text and run compliance analysis.
          </p>
        </div>

        <button
          onClick={handleUpload}
          disabled={loading}
          className="bg-primary text-white px-5 py-2 rounded-md hover:opacity-90 transition disabled:opacity-50"
        >
          {loading ? "Processing..." : "Upload & Analyze"}
        </button>
      </div>

      {/* Pipeline Visualization */}
      <div className="border rounded-xl p-6 space-y-4 bg-background">
        <h2 className="font-semibold text-lg">Processing Pipeline</h2>

        <div className="grid grid-cols-4 gap-4 text-center text-sm">

          {/* Upload */}
          <div
            className={`p-3 border rounded-lg transition-all
            ${
              pipelineStage !== "IDLE"
                ? "bg-green-700 text-white border-green-700"
                : "bg-muted"
            }`}
          >
            📄
            <div>Upload</div>
          </div>

          {/* OCR */}
          <div
            className={`p-3 border rounded-lg transition-all
            ${
              pipelineStage === "OCR_RUNNING" ||
              pipelineStage === "ANALYZING" ||
              pipelineStage === "COMPLETED"
                ? "bg-green-700 text-white border-green-700"
                : "bg-muted"
            }`}
          >
            🔍
            <div>OCR</div>
          </div>

          {/* AI Analysis */}
          <div
            className={`p-3 border rounded-lg transition-all
            ${
              pipelineStage === "ANALYZING" ||
              pipelineStage === "COMPLETED"
                ? "bg-green-700 text-white border-green-700"
                : "bg-muted"
            }`}
          >
            🧠
            <div>AI Analysis</div>
          </div>

          {/* Compliance */}
          <div
            className={`p-3 border rounded-lg transition-all
            ${
              pipelineStage === "COMPLETED"
                ? "bg-green-700 text-white border-green-700"
                : "bg-muted"
            }`}
          >
            ✅
            <div>Compliance Result</div>
          </div>

        </div>

        <p className="text-xs text-muted-foreground">
          After upload, your document will move through this automated pipeline.
          Results will appear in the Documents dashboard once processing
          completes.
        </p>
      </div>

      {/* Status */}
      {status && (
        <div className="border rounded-md p-4 text-sm bg-muted">
          {status}
        </div>
      )}
    </div>
  )
}