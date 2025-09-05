import { AlignmentType, Document, ExternalHyperlink, Packer, Paragraph, TextRun } from 'docx'
import { saveAs } from 'file-saver'

/**
 * Reference
 */
interface Reference {
  title: string
  url: string
}

interface DataType {
  font: string
  content: string
  reference?: Reference[]
}

/**
 *
 * @param data
 * @returns
 */
export function exportToWord(data: DataType[]) {
  if (!Array.isArray(data) || data.length === 0) {
    ElMessage.error('暂无可导出内容！')
    return
  }
  const children: Paragraph[] = []
  let fileTitle: string | null = null

  data.forEach((node: DataType) => {
    let para
    if (node.font === 'h1') {
      fileTitle = node.content
      para = new Paragraph({
        children: [
          new TextRun({
            text: node.content,
            color: '000000',
            size: 32,
            font: '宋体',
          }),
        ],
        spacing: {
          before: 400,
          after: 200,
        },
        alignment: AlignmentType.CENTER,
      })
    } else if (node.font === 'h2') {
      para = new Paragraph({
        children: [
          new TextRun({
            text: node.content,
            color: '000000',
            size: 28,
            font: '宋体',
            bold: true,
          }),
        ],
        spacing: {
          before: 300,
          after: 150,
        },
        alignment: AlignmentType.LEFT,
        indent: {
          firstLine: 480, // 2 characters (1 character = 360 twips)
        },
      })
    } else if (node.font === 'h3') {
      para = new Paragraph({
        children: [
          new TextRun({
            text: node.content,
            color: '000000',
            size: 24,
            font: '宋体',
            bold: true,
          }),
        ],
        spacing: {
          before: 200,
          after: 100,
        },
        alignment: AlignmentType.LEFT,
        indent: {
          firstLine: 480, // 2 characters (1 character = 360 twips)
        },
      })
    } else if (node.font === 'text') {
      para = new Paragraph({
        children: [
          new TextRun({
            text: node.content,
            color: '000000',
            size: 24,
            font: '宋体',
          }),
        ],
        spacing: {
          before: 100,
          after: 100,
          line: 360,
        },
        alignment: AlignmentType.JUSTIFIED,
        indent: {
          firstLine: 480, // 2 characters (1 character = 360 twips)
        },
      })
    }

    if (para) {
      children.push(para)
    }

    if (node.reference && node.reference.length > 0) {
      node.reference.forEach((ref: Reference) => {
        ref.title = `链接：${ref.title}`
        children.push(
          new Paragraph({
            children: [
              new ExternalHyperlink({
                children: [
                  new TextRun({
                    text: ref.title,
                    style: 'Hyperlink',
                    color: '0000FF',
                    underline: {},
                    font: '宋体',
                    size: 24,
                  }),
                ],
                link: ref.url,
              }),
            ],
            spacing: { before: 100, after: 100 },
            alignment: AlignmentType.LEFT,
          }),
        )
      })
    }
  })

  const doc = new Document({
    styles: {
      paragraphStyles: [
        {
          id: 'Normal',
          name: 'Normal',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: {
            font: '宋体',
            size: 24,
            color: '000000',
          },
          paragraph: {
            spacing: {
              line: 360,
            },
          },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 2.54cm
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children,
      },
    ],
  })

  Packer.toBlob(doc).then((blob) => {
    saveAs(blob, `${fileTitle}.docx`)
  })
}
