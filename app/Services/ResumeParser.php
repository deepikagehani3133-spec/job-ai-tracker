<?php

namespace App\Services;

use PhpOffice\PhpWord\Element\AbstractContainer;
use PhpOffice\PhpWord\Element\Text;
use PhpOffice\PhpWord\Element\TextRun;
use PhpOffice\PhpWord\IOFactory;
use RuntimeException;
use Smalot\PdfParser\Parser as PdfParser;
use Throwable;
use ZipArchive;

/**
 * Extracts clean plain text from uploaded resume files (.pdf, .docx, .doc, .txt, .md)
 * using smalot/pdfparser and phpoffice/phpword.
 */
class ResumeParser
{
    public function parse(string $path, string $extension): string
    {
        $ext = strtolower($extension);

        $raw = match ($ext) {
            'txt', 'md' => (string) file_get_contents($path),
            'pdf' => $this->parsePdf($path),
            'docx', 'doc' => $this->parseWord($path, $ext),
            default => throw new RuntimeException("Unsupported resume file type: .{$ext}"),
        };

        // Normalize whitespace while preserving line breaks for section readability.
        $raw = str_replace(["\r\n", "\r"], "\n", $raw);
        $raw = preg_replace('/[ \t]+/', ' ', $raw) ?? $raw;
        $raw = preg_replace('/\n{3,}/', "\n\n", $raw) ?? $raw;

        return trim($raw);
    }

    private function parsePdf(string $path): string
    {
        try {
            $parser = new PdfParser;
            $pdf = $parser->parseFile($path);
            return $pdf->getText();
        } catch (Throwable $e) {
            throw new RuntimeException('Unable to parse PDF file: '.$e->getMessage(), 0, $e);
        }
    }

    private function parseWord(string $path, string $ext): string
    {
        try {
            $readerName = $ext === 'doc' ? 'MsDoc' : 'Word2007';
            $phpWord = IOFactory::load($path, $readerName);
            $parts = [];

            foreach ($phpWord->getSections() as $section) {
                $parts[] = $this->extractContainerText($section);
            }

            $text = trim(implode("\n", array_filter($parts)));
            if ($text !== '') {
                return $text;
            }
        } catch (Throwable) {
            // Fall through to ZipArchive XML fallback for non-standard .docx files.
        }

        if ($ext === 'docx') {
            return $this->parseDocxXmlFallback($path);
        }

        return '';
    }

    private function extractContainerText(AbstractContainer $container): string
    {
        $lines = [];

        foreach ($container->getElements() as $element) {
            if ($element instanceof Text) {
                $lines[] = $element->getText();
            } elseif ($element instanceof TextRun) {
                $run = '';
                foreach ($element->getElements() as $child) {
                    if ($child instanceof Text) {
                        $run .= $child->getText();
                    }
                }
                if ($run !== '') {
                    $lines[] = $run;
                }
            } elseif ($element instanceof AbstractContainer) {
                $nested = $this->extractContainerText($element);
                if ($nested !== '') {
                    $lines[] = $nested;
                }
            } elseif (method_exists($element, 'getRows')) {
                foreach ($element->getRows() as $row) {
                    $cells = [];
                    foreach ($row->getCells() as $cell) {
                        $cellText = trim($this->extractContainerText($cell));
                        if ($cellText !== '') {
                            $cells[] = $cellText;
                        }
                    }
                    if (! empty($cells)) {
                        $lines[] = implode(' | ', $cells);
                    }
                }
            }
        }

        return implode("\n", $lines);
    }

    private function parseDocxXmlFallback(string $path): string
    {
        if (! class_exists(ZipArchive::class)) {
            return '';
        }

        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            return '';
        }

        $xml = $zip->getFromName('word/document.xml');
        $zip->close();

        if (! is_string($xml) || $xml === '') {
            return '';
        }

        $xml = str_replace(['</w:p>', '</w:tr>'], "\n", $xml);
        return html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8');
    }
}
