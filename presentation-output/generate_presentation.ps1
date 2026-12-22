$ErrorActionPreference = 'Stop'
$OutputDir = Join-Path (Get-Location).Path 'presentation-output'
$PptxPath = Join-Path $OutputDir 'Restaurant_POS_College_Project_Presentation.pptx'
$Stage = Join-Path $env:TEMP ('restaurant-pos-pptx-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $Stage
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/slides') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/slides/_rels') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/_rels') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/slideLayouts/_rels') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/slideMasters/_rels') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage 'ppt/theme') -Force
$null = New-Item -ItemType Directory -Path (Join-Path $Stage '_rels') -Force

$script:Id = 2
$script:Shapes = [System.Collections.Generic.List[string]]::new()
$script:W = 914400
$script:H = 914400
function E([string]$Value) { return [System.Security.SecurityElement]::Escape($Value) }
function P([double]$Value) { return [string][math]::Round($Value * 914400) }
function Add-Text([double]$X,[double]$Y,[double]$W,[double]$H,[string]$Text,[int]$Size=18,[string]$Color='F3F5F8',[bool]$Bold=$false,[string]$Align='l',[string]$Fill='172031',[bool]$Round=$true) {
  $Text = $Text.Replace('`n',"`n")
  $id=$script:Id; $script:Id++
  $geom=if($Round){'<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>'}else{'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'}
  $boldAttr=if($Bold){' b="1"'}else{''}
  $paras=[System.Collections.Generic.List[string]]::new()
  foreach($line in ($Text -split "`n")) {
    $safe=E $line
    $paras.Add("<a:p><a:pPr algn=`"$Align`"/><a:r><a:rPr lang=`"hi-IN`" sz=`"$($Size*100)`"$boldAttr dirty=`"0`"><a:solidFill><a:srgbClr val=`"$Color`"/></a:solidFill><a:latin typeface=`"Aptos`"/><a:ea typeface=`"Nirmala UI`"/><a:cs typeface=`"Nirmala UI`"/></a:rPr><a:t xml:space=`"preserve`">$safe</a:t></a:r><a:endParaRPr lang=`"hi-IN`" sz=`"$($Size*100)`"/></a:p>")
  }
  $body="<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Text $id`"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=`"$(P $X)`" y=`"$(P $Y)`"/><a:ext cx=`"$(P $W)`" cy=`"$(P $H)`"/></a:xfrm>$geom<a:solidFill><a:srgbClr val=`"$Fill`"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap=`"square`" lIns=`"150000`" rIns=`"140000`" tIns=`"80000`" bIns=`"70000`" anchor=`"ctr`"><a:spAutoFit/></a:bodyPr><a:lstStyle/>$($paras -join '')</p:txBody></p:sp>"
  $script:Shapes.Add($body)
}
function Add-Card([double]$X,[double]$Y,[double]$W,[double]$H,[string]$Title,[string]$Body,[string]$Accent='FF9137',[int]$TitleSize=19,[int]$BodySize=14) {
  $Body = $Body.Replace('`n',"`n")
  Add-Text $X $Y $W $H "$Title`n$Body" $BodySize 'D7DCE5' $false 'l' '172031' $true
  $script:Shapes.RemoveAt($script:Shapes.Count-1)
  $id=$script:Id; $script:Id++
  $t=E $Title; $lines=[System.Collections.Generic.List[string]]::new(); $lines.Add("<a:p><a:pPr algn=`"l`"/><a:r><a:rPr lang=`"hi-IN`" sz=`"$($TitleSize*100)`" b=`"1`" dirty=`"0`"><a:solidFill><a:srgbClr val=`"F7F8FA`"/></a:solidFill><a:latin typeface=`"Aptos Display`"/><a:ea typeface=`"Nirmala UI`"/><a:cs typeface=`"Nirmala UI`"/></a:rPr><a:t>$t</a:t></a:r></a:p>")
  foreach($line in ($Body -split "`n")){ $s=E $line; $lines.Add("<a:p><a:pPr algn=`"l`"/><a:r><a:rPr lang=`"hi-IN`" sz=`"$($BodySize*100)`" dirty=`"0`"><a:solidFill><a:srgbClr val=`"D4DAE3`"/></a:solidFill><a:latin typeface=`"Aptos`"/><a:ea typeface=`"Nirmala UI`"/></a:rPr><a:t xml:space=`"preserve`">$s</a:t></a:r></a:p>") }
  $script:Shapes.Add("<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Card $id`"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=`"$(P $X)`" y=`"$(P $Y)`"/><a:ext cx=`"$(P $W)`" cy=`"$(P $H)`"/></a:xfrm><a:prstGeom prst=`"roundRect`"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val=`"172031`"/></a:solidFill><a:ln w=`"12000`"><a:solidFill><a:srgbClr val=`"$Accent`"/></a:solidFill></a:ln></p:spPr><p:txBody><a:bodyPr wrap=`"square`" lIns=`"170000`" rIns=`"150000`" tIns=`"120000`" bIns=`"100000`" anchor=`"ctr`"><a:spAutoFit/></a:bodyPr><a:lstStyle/>$($lines -join '')</p:txBody></p:sp>")
}
function Add-Line([double]$X1,[double]$Y1,[double]$X2,[double]$Y2,[string]$Color='FF9137') {
  $id=$script:Id; $script:Id++; $x=[math]::Min($X1,$X2); $y=[math]::Min($Y1,$Y2); $cx=[math]::Abs($X2-$X1); $cy=[math]::Abs($Y2-$Y1); if($cx -lt .01){$cx=.01};if($cy -lt .01){$cy=.01}
  $script:Shapes.Add("<p:sp><p:nvSpPr><p:cNvPr id=`"$id`" name=`"Connector $id`"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x=`"$(P $x)`" y=`"$(P $y)`"/><a:ext cx=`"$(P $cx)`" cy=`"$(P $cy)`"/></a:xfrm><a:prstGeom prst=`"line`"><a:avLst/></a:prstGeom><a:ln w=`"24000`"><a:solidFill><a:srgbClr val=`"$Color`"/></a:solidFill><a:tailEnd type=`"none`"/><a:headEnd type=`"triangle`"/></a:ln></p:spPr></p:sp>")
}
function Start-Slide([int]$N,[string]$Title,[string]$Kicker='RESTAURANT POS MANAGEMENT SYSTEM') {
  $script:Id=2; $script:Shapes=[System.Collections.Generic.List[string]]::new()
  Add-Text .55 .28 11.9 .32 $Kicker 10 'FF9137' $true 'l' '0C121F' $false
  Add-Text .55 .68 12.2 .62 $Title 28 'F7F8FA' $true 'l' '0C121F' $false
  Add-Text 11.85 7.05 .95 .25 ("{0:D2} / 15" -f $N) 10 '9BA5B5' $false 'r' '0C121F' $false
}
function Save-Slide([int]$N) {
  $root="<p:spTree><p:nvGrpSpPr><p:cNvPr id=`"1`" name=`"`"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=`"0`" y=`"0`"/><a:ext cx=`"0`" cy=`"0`"/><a:chOff x=`"0`" y=`"0`"/><a:chExt cx=`"0`" cy=`"0`"/></a:xfrm></p:grpSpPr>$($script:Shapes -join '')</p:spTree>"
  $xml="<?xml version=`"1.0`" encoding=`"UTF-8`" standalone=`"yes`"?><p:sld xmlns:a=`"http://schemas.openxmlformats.org/drawingml/2006/main`" xmlns:r=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships`" xmlns:p=`"http://schemas.openxmlformats.org/presentationml/2006/main`"><p:cSld name=`"Slide $N`"><p:bg><p:bgPr><a:solidFill><a:srgbClr val=`"0C121F`"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>$root</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>"
  [IO.File]::WriteAllText((Join-Path $Stage "ppt/slides/slide$N.xml"),$xml,[Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $Stage "ppt/slides/_rels/slide$N.xml.rels"),"<?xml version=`"1.0`" encoding=`"UTF-8`" standalone=`"yes`"?><Relationships xmlns=`"http://schemas.openxmlformats.org/package/2006/relationships`"><Relationship Id=`"rId1`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout`" Target=`"../slideLayouts/slideLayout1.xml`"/></Relationships>",[Text.UTF8Encoding]::new($false))
}
function Cards([object[]]$Items,[int]$Cols=3,[double]$Top=1.65,[double]$CardH=1.55) {
  $gap=.22; $left=.55; $usable=12.23; $cw=($usable-($Cols-1)*$gap)/$Cols
  for($i=0;$i -lt $Items.Count;$i++){ $row=[math]::Floor($i/$Cols);$col=$i%$Cols;$it=$Items[$i];Add-Card ($left+$col*($cw+$gap)) ($Top+$row*($CardH+.22)) $cw $CardH $it[0] $it[1] $it[2] }
}

. ([scriptblock]::Create((Get-Content -Raw -Encoding UTF8 (Join-Path $OutputDir 'slides-content-en.ps1'))))

# Minimal valid OOXML presentation package (all slide content remains editable shapes/text).
$ct=@'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
'@
for($i=1;$i -le 15;$i++){ $ct += "<Override PartName=`"/ppt/slides/slide$i.xml`" ContentType=`"application/vnd.openxmlformats-officedocument.presentationml.slide+xml`"/>" }
$ct+='</Types>'; [IO.File]::WriteAllText((Join-Path $Stage '[Content_Types].xml'),$ct,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage '_rels/.rels'),'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>',[Text.UTF8Encoding]::new($false))
$srels=''; for($i=1;$i -le 15;$i++){$srels+="<Relationship Id=`"rId$i`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide`" Target=`"slides/slide$i.xml`"/>"};$srels+='<Relationship Id="rId16" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>'
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/_rels/presentation.xml.rels'),"<Relationships xmlns=`"http://schemas.openxmlformats.org/package/2006/relationships`">$srels</Relationships>",[Text.UTF8Encoding]::new($false))
$ids='';for($i=1;$i -le 15;$i++){$ids+="<p:sldId id=`"$($255+$i)`" r:id=`"rId$i`"/>"}
$pres="<?xml version=`"1.0`" encoding=`"UTF-8`" standalone=`"yes`"?><p:presentation xmlns:a=`"http://schemas.openxmlformats.org/drawingml/2006/main`" xmlns:r=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships`" xmlns:p=`"http://schemas.openxmlformats.org/presentationml/2006/main`"><p:sldMasterIdLst><p:sldMasterId id=`"2147483648`" r:id=`"rId16`"/></p:sldMasterIdLst><p:sldIdLst>$ids</p:sldIdLst><p:sldSz cx=`"12192000`" cy=`"6858000`" type=`"screen16x9`"/><p:notesSz cx=`"6858000`" cy=`"9144000`"/><p:defaultTextStyle/></p:presentation>"
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/presentation.xml'),$pres,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/slideLayouts/slideLayout1.xml'),'<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>',[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/slideLayouts/_rels/slideLayout1.xml.rels'),'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>',[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/slideMasters/slideMaster1.xml'),'<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap accent1="FF9137" accent2="405CF5" accent3="19B68A" accent4="C99136" accent5="8A68D7" accent6="E36B4B" bg1="0C121F" tx1="F7F8FA" bg2="172031" tx2="D4DAE3" hlink="FF9137" folHlink="8A68D7" dk1="0C121F" lt1="FFFFFF" dk2="172031" lt2="F3F5F8"/><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>',[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/slideMasters/_rels/slideMaster1.xml.rels'),'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>',[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $Stage 'ppt/theme/theme1.xml'),'<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Restaurant Navy"><a:themeElements><a:clrScheme name="Restaurant"><a:dk1><a:srgbClr val="0C121F"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="172031"/></a:dk2><a:lt2><a:srgbClr val="F3F5F8"/></a:lt2><a:accent1><a:srgbClr val="FF9137"/></a:accent1><a:accent2><a:srgbClr val="405CF5"/></a:accent2><a:accent3><a:srgbClr val="19B68A"/></a:accent3><a:accent4><a:srgbClr val="C99136"/></a:accent4><a:accent5><a:srgbClr val="8A68D7"/></a:accent5><a:accent6><a:srgbClr val="E36B4B"/></a:accent6><a:hlink><a:srgbClr val="FF9137"/></a:hlink><a:folHlink><a:srgbClr val="8A68D7"/></a:folHlink></a:clrScheme><a:fontScheme name="Restaurant"><a:majorFont><a:latin typeface="Aptos Display"/><a:ea typeface="Nirmala UI"/><a:cs typeface="Nirmala UI"/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/><a:ea typeface="Nirmala UI"/><a:cs typeface="Nirmala UI"/></a:minorFont></a:fontScheme><a:fmtScheme name="Restaurant"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>',[Text.UTF8Encoding]::new($false))
if(Test-Path $PptxPath){Remove-Item -LiteralPath $PptxPath -Force}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open($PptxPath,[IO.Compression.ZipArchiveMode]::Create)
try { foreach($file in Get-ChildItem -LiteralPath $Stage -File -Recurse){$rel=$file.FullName.Substring($Stage.Length+1).Replace('\','/');$entry=$archive.CreateEntry($rel,[IO.Compression.CompressionLevel]::Optimal);$src=[IO.File]::OpenRead($file.FullName);$dst=$entry.Open();try{$src.CopyTo($dst)}finally{$dst.Dispose();$src.Dispose()}} } finally {$archive.Dispose()}
Remove-Item -LiteralPath $Stage -Recurse -Force
Write-Output "Created $PptxPath"

