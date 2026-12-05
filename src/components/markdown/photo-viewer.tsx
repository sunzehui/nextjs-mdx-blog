'use client'
import { PhotoSlider } from 'react-photo-view'
import 'react-photo-view/dist/react-photo-view.css'

interface PhotoViewerProps {
  src: string
  onClose: () => void
}

/**
 * 大图预览。单独成文件是为了能被 Image 动态 import：
 * 文章里没有图片时不必下载它的 JS / CSS，有图片时也要等用户点开才加载。
 */
export default function PhotoViewer({ src, onClose }: PhotoViewerProps) {
  return <PhotoSlider images={[{ key: src, src }]} index={0} visible onClose={onClose} />
}
